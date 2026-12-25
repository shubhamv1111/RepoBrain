"""Find the code that answers a question by combining keyword and semantic search."""

from __future__ import annotations

import asyncio
import re
from collections import OrderedDict, defaultdict

from database import get_db
from services.ingestion.cloner import NOT_CODE
from services.ingestion.parser import parse_files
from services.paths import is_support
from services.search import semantic
from services.search.keyword import KeywordIndex

_CACHE_SIZE = 8
_SUPPORT_WEIGHT = 0.4
_MAX_SUPPORT = 2
_ABOUT_SUPPORT = re.compile(r"(?i)\b(tests?|testing|specs?|examples?|docs?|documentation|readme|usage)\b")
_cache: OrderedDict[tuple[str, str], tuple[list[dict], KeywordIndex]] = OrderedDict()


async def load_files(repo_id: str) -> list[dict]:
    cursor = get_db().files.find({"repoId": repo_id}, {"_id": 0, "repoId": 0}).sort("path", 1)
    return await cursor.to_list(None)


async def _load(repo_id: str, version: str) -> tuple[list[dict], KeywordIndex]:
    """Parse and index a repository, keeping the most recently used ones in memory."""
    key = (repo_id, version)
    if key not in _cache:
        files = await load_files(repo_id)
        await remember(repo_id, version, await asyncio.to_thread(parse_files, files))
    _cache.move_to_end(key)
    return _cache[key]


async def remember(repo_id: str, version: str, chunks: list[dict]) -> None:
    """Keep a repository's index in memory, so the next question does not have to load it."""
    _cache[(repo_id, version)] = (chunks, await asyncio.to_thread(KeywordIndex, chunks))
    while len(_cache) > _CACHE_SIZE:
        _cache.popitem(last=False)


async def retrieve(repo_id: str, version: str, query: str, limit: int = 8) -> list[dict]:
    chunks, index = await _load(repo_id, version)
    pool = limit * 10  # wide, because tests often mention a feature more than its code does
    by_word = index.search(query, pool)
    by_meaning = await asyncio.to_thread(semantic.search, repo_id, version, query, pool)

    # Reciprocal rank fusion: a chunk ranked well by either search rises to the top.
    scores: dict[int, float] = defaultdict(float)
    for ranking in (by_word, by_meaning):
        for rank, i in enumerate(ranking):
            if i < len(chunks):
                scores[i] += 1 / (20 + rank)

    # Questions are about the code itself, unless they say otherwise.
    support: set[int] = set()
    if not _ABOUT_SUPPORT.search(query):
        support = {i for i in scores if is_support(chunks[i]["path"]) or chunks[i]["language"] in NOT_CODE}
        for i in support:
            scores[i] *= _SUPPORT_WEIGHT
    has_code = len(support) < len(scores)

    picked, per_file = [], defaultdict(int)
    for i in sorted(scores, key=scores.__getitem__, reverse=True):
        chunk = chunks[i]
        if i in support and has_code:
            if per_file[""] == _MAX_SUPPORT:
                continue
            per_file[""] += 1
        if per_file[chunk["path"]] < 4:  # leave room for other files
            per_file[chunk["path"]] += 1
            picked.append(chunk)
        if len(picked) == limit:
            break
    return picked
