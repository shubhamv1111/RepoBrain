"""Find the code that answers a question by combining keyword and semantic search."""

from __future__ import annotations

import asyncio
from collections import OrderedDict, defaultdict

from database import get_db
from services.ingestion.parser import parse_files
from services.search import semantic
from services.search.keyword import KeywordIndex

_CACHE_SIZE = 8
_cache: OrderedDict[tuple[str, str], tuple[list[dict], KeywordIndex]] = OrderedDict()


async def load_files(repo_id: str) -> list[dict]:
    cursor = get_db().files.find({"repoId": repo_id}, {"_id": 0, "repoId": 0}).sort("path", 1)
    return await cursor.to_list(None)


async def _load(repo_id: str, version: str) -> tuple[list[dict], KeywordIndex]:
    """Parse and index a repository, keeping the most recently used ones in memory."""
    key = (repo_id, version)
    if key not in _cache:
        files = await load_files(repo_id)

        def build():
            chunks = parse_files(files)
            return chunks, KeywordIndex(chunks)

        _cache[key] = await asyncio.to_thread(build)
        while len(_cache) > _CACHE_SIZE:
            _cache.popitem(last=False)
    _cache.move_to_end(key)
    return _cache[key]


async def retrieve(repo_id: str, version: str, query: str, limit: int = 8) -> list[dict]:
    chunks, index = await _load(repo_id, version)
    pool = limit * 3
    by_word = index.search(query, pool)
    by_meaning = await asyncio.to_thread(semantic.search, repo_id, version, query, pool)

    # Reciprocal rank fusion: a chunk ranked well by either search rises to the top.
    scores: dict[int, float] = defaultdict(float)
    for ranking in (by_word, by_meaning):
        for rank, i in enumerate(ranking):
            if i < len(chunks):
                scores[i] += 1 / (20 + rank)

    picked, per_file = [], defaultdict(int)
    for i in sorted(scores, key=scores.__getitem__, reverse=True):
        chunk = chunks[i]
        if per_file[chunk["path"]] < 3:  # leave room for other files
            per_file[chunk["path"]] += 1
            picked.append(chunk)
        if len(picked) == limit:
            break
    return picked
