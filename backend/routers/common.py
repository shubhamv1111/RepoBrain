"""Helpers shared by the routers."""

from __future__ import annotations

import json

from bson import ObjectId
from fastapi import HTTPException
from fastapi.responses import StreamingResponse

from database import get_db
from security import Identity


def object_id(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Not found")
    return ObjectId(value)


async def get_repo(repo_id: str, identity: Identity, fields: dict | None = None) -> dict:
    """Load a repository the caller may see. Private ones exist only for their owner."""
    projection = {**fields, "isPublic": 1, "ownerId": 1} if fields else None
    repo = await get_db().repos.find_one({"_id": object_id(repo_id)}, projection)
    if not repo or (repo.get("isPublic") is False and repo.get("ownerId") != identity.key):
        raise HTTPException(404, "Repository not found")
    return repo


def require_ready(repo: dict) -> None:
    from services.ingestion.pipeline import SCHEMA

    if repo.get("status") != "ready":
        raise HTTPException(409, "This repository is still being indexed")
    if repo.get("schema") != SCHEMA:
        raise HTTPException(409, "This repository was indexed by an older version. Re-index it to continue.")


def sse(events) -> StreamingResponse:
    """Send an async iterator of dicts as server-sent events."""

    async def body():
        async for event in events:
            yield f"data: {json.dumps(event, default=str)}\n\n"

    return StreamingResponse(
        body(), media_type="text/event-stream", headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )
