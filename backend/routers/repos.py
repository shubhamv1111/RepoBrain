"""Add repositories, follow their indexing progress and re-index them."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, Header, HTTPException

from database import WORKER, get_db
from models.requests import LLMChoice, ReindexRequest, RepoCreate
from routers.common import get_repo, sse
from security import Identity, get_identity, guest_key
from services.github_service import GitHubSignInExpired, RepoUnavailable, fetch_repo_info, list_user_repos, parse_repo_url
from services.ingestion import pipeline
from services.llm.client import ResolvedLLM, resolve_llm
from services.search import semantic

router = APIRouter(tags=["repos"])

_IGNORE_CASE = {"locale": "en", "strength": 2}
_FINISHED = ("ready", "failed")


def _card(doc: dict) -> dict:
    metrics = doc.get("metrics") or {}
    return {
        "id": str(doc["_id"]),
        "owner": doc["owner"],
        "name": doc["name"],
        "description": doc.get("description", ""),
        "isPublic": doc.get("isPublic", True),
        "status": doc["status"],
        "files": metrics.get("files", metrics.get("filesIndexed", 0)),
        "language": next((l["name"] for l in doc.get("languages") or []), None),
        "needsReindex": doc["status"] == "ready" and doc.get("schema") != pipeline.SCHEMA,
        "indexedAt": doc.get("indexedAt"),
    }


@router.get("/repos")
async def list_repos(identity: Identity = Depends(get_identity)):
    """The caller's library: only what they added themselves."""
    cursor = get_db().repos.find(
        {"savedBy": identity.key},
        {"owner": 1, "name": 1, "description": 1, "isPublic": 1, "status": 1, "metrics": 1,
         "languages": 1, "schema": 1, "indexedAt": 1},
    )
    docs = await cursor.to_list(200)
    now = datetime.now(timezone.utc)
    docs.sort(key=lambda d: now if d["status"] not in _FINISHED else d.get("indexedAt") or d["_id"].generation_time, reverse=True)
    return {"repos": [_card(d) for d in docs]}


@router.get("/github/repos")
async def list_github_repos(identity: Identity = Depends(get_identity)):
    """The caller's own repositories on GitHub, to pick one from."""
    not_connected = {"connected": False, "privateAccess": False, "more": False, "repos": []}
    if not identity.github_token:
        return not_connected
    try:
        return {"connected": True, **await list_user_repos(identity.github_token)}
    except GitHubSignInExpired:
        return not_connected
    except RepoUnavailable as exc:
        raise HTTPException(502, str(exc)) from None


@router.delete("/repos/{repo_id}", status_code=204)
async def remove_repo(repo_id: str, identity: Identity = Depends(get_identity)):
    """Take a repository out of the caller's library. A private one is deleted for good."""
    db = get_db()
    repo = await get_repo(repo_id, identity, {"status": 1})
    if repo.get("isPublic") is False:
        if repo["status"] not in _FINISHED:
            raise HTTPException(409, "Wait until indexing has finished, then remove it.")
        await db.repos.delete_one({"_id": repo["_id"]})
        await db.files.delete_many({"repoId": repo_id})
        await asyncio.to_thread(semantic.delete_index, repo_id)
    else:
        await db.repos.update_one({"_id": repo["_id"]}, {"$pull": {"savedBy": identity.key}})
    await db.sessions.delete_many({"repoId": repo_id, "ownerKey": identity.key})


@router.post("/library/claim", status_code=204)
async def claim_guest_work(identity: Identity = Depends(get_identity), x_guest_id: str | None = Header(default=None)):
    """After signing in, move what this browser added as a guest to the account."""
    guest = guest_key(x_guest_id)
    if not identity.signed_in or not guest:
        raise HTTPException(400, "Nothing to move")
    db = get_db()
    await db.sessions.update_many({"ownerKey": guest}, {"$set": {"ownerKey": identity.key}})
    await db.repos.update_many({"savedBy": guest}, {"$addToSet": {"savedBy": identity.key}})
    await db.repos.update_many({"savedBy": guest}, {"$pull": {"savedBy": guest}})


async def _optional_llm(identity: Identity, choice: LLMChoice | None) -> ResolvedLLM | None:
    """Indexing works without AI; only the written summary needs it."""
    try:
        return await resolve_llm(identity, choice)
    except HTTPException:
        return None


@router.post("/repos", status_code=202)
async def add_repo(body: RepoCreate, identity: Identity = Depends(get_identity)):
    """Index a repository, or return it straight away if that is already done."""
    token = (body.githubToken or "").strip() or None
    if token and not identity.signed_in:
        raise HTTPException(401, "Sign in to index private repositories, so that only you can see them.")
    try:
        owner, name = parse_repo_url(body.repoUrl)
        info = await fetch_repo_info(owner, name, token, identity.github_token)
    except RepoUnavailable as exc:
        raise HTTPException(400, str(exc)) from None

    db = get_db()
    owner_id = identity.key if info["private"] else None
    match = {"owner": info["owner"], "name": info["name"]}
    match |= {"isPublic": False, "ownerId": owner_id} if info["private"] else {"isPublic": {"$ne": False}}
    existing = await db.repos.find_one(match, collation=_IGNORE_CASE, sort=[("schema", -1), ("createdAt", -1)])

    if existing:
        repo_id = str(existing["_id"])
        busy = existing["status"] not in _FINISHED
        current = existing["status"] == "ready" and existing.get("schema") == pipeline.SCHEMA
        await db.repos.update_one({"_id": existing["_id"]}, {"$addToSet": {"savedBy": identity.key}})
        if busy or current:
            return {"repoId": repo_id, "alreadyIndexed": current}

    fields = {
        "repoUrl": f"https://github.com/{info['owner']}/{info['name']}",
        "owner": info["owner"],
        "name": info["name"],
        "description": info["description"],
        "stars": info["stars"],
        "isPublic": not info["private"],
        "ownerId": owner_id,
        "status": "queued",
        "worker": WORKER,
        "error": None,
    }
    llm = await _optional_llm(identity, body.llm)
    if existing:
        await db.repos.update_one({"_id": existing["_id"]}, {"$set": fields})
    else:
        result = await db.repos.insert_one({**fields, "savedBy": [identity.key], "createdAt": datetime.now(timezone.utc)})
        repo_id = str(result.inserted_id)
    clone_token = (token or identity.github_token) if info["private"] else None
    pipeline.start_indexing(repo_id, info["owner"], info["name"], clone_token, llm)
    return {"repoId": repo_id, "alreadyIndexed": False}


@router.post("/repos/{repo_id}/reindex", status_code=202)
async def reindex(repo_id: str, body: ReindexRequest, identity: Identity = Depends(get_identity)):
    repo = await get_repo(repo_id, identity)
    token = (body.githubToken or "").strip() or None
    is_private = repo.get("isPublic") is False
    if is_private and not (token or identity.github_token):
        raise HTTPException(400, "Connect GitHub or enter an access token to update this private repository.")
    try:
        info = await fetch_repo_info(repo["owner"], repo["name"], token, identity.github_token)
    except RepoUnavailable as exc:
        raise HTTPException(400, str(exc)) from None
    if info["private"] and not is_private:
        # Everyone can open this copy, so private code must not end up in it.
        raise HTTPException(400, "This repository is private now. Add it again to get a copy that only you can open.")

    llm = await _optional_llm(identity, body.llm)
    # Matching on the status makes two quick clicks start one job.
    claimed = await get_db().repos.update_one(
        {"_id": repo["_id"], "status": {"$in": _FINISHED}}, {"$set": {"status": "queued", "worker": WORKER, "error": None}}
    )
    if claimed.modified_count:
        clone_token = (token or identity.github_token) if info["private"] else None
        pipeline.start_indexing(repo_id, repo["owner"], repo["name"], clone_token, llm)
    return {"repoId": repo_id}


@router.get("/repos/{repo_id}/progress")
async def progress(repo_id: str, identity: Identity = Depends(get_identity)):
    """Stream status changes until indexing ends. Safe to reconnect at any time."""
    await get_repo(repo_id, identity, {"status": 1})

    async def events():
        last = None
        for _ in range(1800):  # 15 minutes at most
            repo = await get_db().repos.find_one({"_id": ObjectId(repo_id)}, {"status": 1, "error": 1})
            if repo is None:
                return
            state = {"status": repo["status"], "error": repo.get("error")}
            if state != last:
                yield state
                last = state
            if repo["status"] in _FINISHED:
                return
            await asyncio.sleep(0.5)

    return sse(events())
