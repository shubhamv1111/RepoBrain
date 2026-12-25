"""Everything RepoBrain knows about a repository: overview, files and code insights."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException

from database import get_db
from models.requests import SummaryRequest
from routers.common import get_repo, require_ready
from security import Identity, get_identity
from services.ingestion import pipeline
from services.llm.client import resolve_llm

router = APIRouter(tags=["insights"])


@router.get("/repos/{repo_id}/overview")
async def overview(repo_id: str, identity: Identity = Depends(get_identity)):
    """Repository details and its file list. Also answers while indexing is running."""
    repo = await get_repo(repo_id, identity)
    current = repo.get("schema") == pipeline.SCHEMA
    ready = repo["status"] == "ready" and current

    files: list[dict] = []
    if ready:
        pipeline.ensure_semantic_index(repo)
        cursor = get_db().files.find({"repoId": repo_id}, {"_id": 0, "path": 1, "lines": 1}).sort("path", 1)
        files = await cursor.to_list(None)

    return {
        "id": repo_id,
        "repoUrl": repo.get("repoUrl", ""),
        "owner": repo["owner"],
        "name": repo["name"],
        "description": repo.get("description", ""),
        "stars": repo.get("stars", 0),
        "isPublic": repo.get("isPublic", True),
        "status": repo["status"],
        "error": repo.get("error"),
        "needsReindex": repo["status"] == "ready" and not current,
        "indexedAt": repo.get("indexedAt"),
        "metrics": repo.get("metrics") if ready else None,
        "languages": repo.get("languages", []) if ready else [],
        "summary": repo.get("summary") if ready else None,
        "aiStatus": repo.get("aiStatus") if ready else None,
        "aiError": repo.get("aiError") if ready else None,
        "mermaidDiagram": repo.get("mermaidDiagram") if ready else None,
        "diagramSource": repo.get("diagramSource") if ready else None,
        "readingPath": repo.get("readingPath", []) if ready else [],
        "saved": identity.key in repo.get("savedBy", []),
        "files": files,
    }


@router.get("/repos/{repo_id}/file")
async def file_content(repo_id: str, path: str, identity: Identity = Depends(get_identity)):
    await get_repo(repo_id, identity, {"status": 1})
    doc = await get_db().files.find_one({"repoId": repo_id, "path": path}, {"_id": 0, "repoId": 0})
    if not doc:
        raise HTTPException(404, "This file is not in the index")
    return doc


@router.get("/repos/{repo_id}/insights")
async def insights(repo_id: str, identity: Identity = Depends(get_identity)):
    """Dependency graph, issues and hotspots, computed once while indexing."""
    repo = await get_repo(repo_id, identity, {"status": 1, "schema": 1, "insights": 1, "recentCommits": 1})
    require_ready(repo)
    commits = [{**c, "files": len(c["files"])} for c in repo["recentCommits"][:30]]
    return {**repo["insights"], "commits": commits}


@router.post("/repos/{repo_id}/summary", status_code=202)
async def rewrite_summary(repo_id: str, body: SummaryRequest, identity: Identity = Depends(get_identity)):
    """Write the AI summary and diagram again, for example after a failure."""
    repo = await get_repo(repo_id, identity, {"status": 1, "schema": 1, "name": 1, "description": 1, "version": 1})
    require_ready(repo)
    llm = await resolve_llm(identity, body.llm)
    claimed = await get_db().repos.update_one(
        {"_id": repo["_id"], "aiStatus": {"$ne": "pending"}}, {"$set": {"aiStatus": "pending", "aiError": None}}
    )
    if claimed.modified_count:
        pipeline.start_describing(repo, llm)
    return {"status": "pending"}
