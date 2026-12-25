"""Index a repository from start to finish, in the background.

A repository is usable as soon as its files are stored (keyword search needs
nothing else). The AI summary and the semantic index follow and update the
repository document when they are done.
"""

from __future__ import annotations

import asyncio
import logging
import time
from datetime import datetime, timezone

from bson import ObjectId

from database import get_db
from services.analysis.architecture import describe_repo, folder_diagram, reading_path
from services.analysis.dependency import build_dependency_graph, find_imports
from services.analysis.hotspots import analyze_hotspots
from services.analysis.issues import detect_issues
from services.ingestion.cloner import NOT_CODE, CloneError, cleanup_clone, clone_repo, collect_files, read_commits
from services.ingestion.parser import count_symbols, parse_files
from services.llm.client import LLMError, ResolvedLLM
from services.search import semantic
from services.search.retriever import load_files, remember

log = logging.getLogger("repobrain.pipeline")

SCHEMA = 3  # repositories indexed by an older layout ask to be re-indexed

_slots = asyncio.Semaphore(2)
_tasks: set[asyncio.Task] = set()
_indexing: set[str] = set()


def _spawn(coroutine) -> None:
    task = asyncio.create_task(coroutine)
    _tasks.add(task)  # asyncio only keeps a weak reference
    task.add_done_callback(_tasks.discard)


async def _update(repo_id: str, **fields) -> None:
    await get_db().repos.update_one({"_id": ObjectId(repo_id)}, {"$set": fields})


def start_indexing(repo_id: str, owner: str, name: str, token: str | None, llm: ResolvedLLM | None) -> None:
    _spawn(_index(repo_id, owner, name, token, llm))


def start_describing(repo: dict, llm: ResolvedLLM) -> None:
    _spawn(_describe(str(repo["_id"]), repo, llm))


def ensure_semantic_index(repo: dict) -> None:
    """Rebuild the vector index if it was lost, for example when a host wiped its disk."""
    if repo.get("semantic") == "ready":
        _spawn(_rebuild_if_missing(str(repo["_id"]), repo["version"]))


def _language_stats(files: list[dict]) -> list[dict]:
    lines: dict[str, int] = {}
    for f in files:
        if f["language"] not in NOT_CODE:
            lines[f["language"]] = lines.get(f["language"], 0) + f["lines"]
    total = sum(lines.values()) or 1
    ranked = sorted(lines.items(), key=lambda x: -x[1])
    return [{"name": n, "percent": round(c * 100 / total, 1)} for n, c in ranked]


async def _index(repo_id: str, owner: str, name: str, token: str | None, llm: ResolvedLLM | None) -> None:
    db = get_db()
    clone_dir = None
    try:
        async with _slots:
            await _update(repo_id, status="cloning")
            clone_dir, git_repo = await asyncio.to_thread(clone_repo, owner, name, token)
            try:
                files = await asyncio.to_thread(collect_files, clone_dir)
                commits = await asyncio.to_thread(read_commits, git_repo)
            finally:
                git_repo.close()
            if not files:
                raise CloneError("This repository has no readable source files.")

            await _update(repo_id, status="analysing")

            def analyse():
                imports = find_imports(files)
                insights = {
                    "dependencyGraph": build_dependency_graph(files, imports),
                    "issues": detect_issues(files),
                    "hotspots": analyze_hotspots(files, commits),
                }
                symbols = sum(count_symbols(f["content"], f["language"]) for f in files)
                return imports, insights, symbols, parse_files(files)

            imports, insights, symbols, chunks = await asyncio.to_thread(analyse)

            await _update(repo_id, status="saving")
            await db.files.delete_many({"repoId": repo_id})
            for start in range(0, len(files), 200):
                await db.files.insert_many([{"repoId": repo_id, **f} for f in files[start : start + 200]])

            version = str(int(time.time()))
            diagram = folder_diagram(imports)
            await _update(
                repo_id,
                status="ready",
                error=None,
                schema=SCHEMA,
                version=version,
                indexedAt=datetime.now(timezone.utc),
                metrics={
                    "files": len(files),
                    "lines": sum(f["lines"] for f in files),
                    "symbols": symbols,
                    "commits": len(commits),
                },
                languages=_language_stats(files),
                insights=insights,
                readingPath=reading_path(files, imports),
                recentCommits=commits,
                summary=None,
                mermaidDiagram=diagram,
                diagramSource="imports" if diagram else None,
                aiStatus="pending" if llm else "failed",
                aiError=None if llm else "No AI model is available. Choose one in Settings.",
                semantic="building",
            )
    except Exception as exc:
        if not isinstance(exc, CloneError):
            log.exception("Indexing %s/%s failed", owner, name)
        message = str(exc) if isinstance(exc, CloneError) else "Indexing failed. Please try again."
        await _update(repo_id, status="failed", error=message)
        return
    finally:
        if clone_dir:
            await asyncio.to_thread(cleanup_clone, clone_dir)

    await remember(repo_id, version, chunks)
    if llm:
        repo = await db.repos.find_one({"_id": ObjectId(repo_id)}, {"name": 1, "description": 1, "version": 1})
        _spawn(_describe(repo_id, repo, llm, files, imports))
    await _embed(repo_id, version, chunks)


async def _describe(repo_id: str, repo: dict, llm: ResolvedLLM, files=None, imports=None) -> None:
    try:
        if files is None:
            files = await load_files(repo_id)
            imports = await asyncio.to_thread(find_imports, files)
        summary, steps, diagram = await describe_repo(llm, repo["name"], repo.get("description", ""), files, imports)
        fields = {"summary": summary, "aiStatus": "ready", "aiError": None}
        if len(steps) >= 3:
            fields["readingPath"] = steps
        if diagram:
            fields |= {"mermaidDiagram": diagram, "diagramSource": "ai"}
    except LLMError as exc:
        fields = {"aiStatus": "failed", "aiError": str(exc)}
    except Exception:
        log.exception("Describing %s failed", repo_id)
        fields = {"aiStatus": "failed", "aiError": "The summary could not be written. Please try again."}
    # Skip the write if the repository was re-indexed meanwhile.
    await get_db().repos.update_one({"_id": ObjectId(repo_id), "version": repo["version"]}, {"$set": fields})


async def _embed(repo_id: str, version: str, chunks: list[dict]) -> None:
    if repo_id in _indexing:
        return
    _indexing.add(repo_id)
    try:
        built = await asyncio.to_thread(semantic.build_index, repo_id, version, chunks)
        state = "ready" if built else "off"
    except Exception:
        log.exception("Semantic index for %s failed; keyword search still works", repo_id)
        state = "off"
    finally:
        _indexing.discard(repo_id)
    await get_db().repos.update_one({"_id": ObjectId(repo_id), "version": version}, {"$set": {"semantic": state}})


async def _rebuild_if_missing(repo_id: str, version: str) -> None:
    if repo_id in _indexing or await asyncio.to_thread(semantic.has_index, repo_id, version):
        return
    chunks = await asyncio.to_thread(parse_files, await load_files(repo_id))
    await _embed(repo_id, version, chunks)
