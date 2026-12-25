"""Ask questions about a repository and manage saved conversations."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from database import get_db
from models.requests import FeedbackRequest, QueryRequest
from routers.common import get_repo, object_id, require_ready, sse
from security import Identity, get_identity
from services.answers import build_prompt, clean_citations
from services.llm.client import LLMError, resolve_llm, stream_text

router = APIRouter(tags=["chat"])


async def _get_session(session_id: str, identity: Identity) -> dict:
    session = await get_db().sessions.find_one({"_id": object_id(session_id), "ownerKey": identity.key})
    if not session:
        raise HTTPException(404, "Conversation not found")
    return session


@router.post("/repos/{repo_id}/query")
async def ask(repo_id: str, body: QueryRequest, identity: Identity = Depends(get_identity)):
    """Stream an answer: one `sources` event, many `token` events, then `done` or `error`."""
    question = body.query.strip()
    if not question:
        raise HTTPException(422, "Type a question first")
    repo = await get_repo(repo_id, identity, {
        "owner": 1, "name": 1, "description": 1, "summary": 1, "languages": 1, "metrics": 1,
        "status": 1, "schema": 1, "version": 1, "recentCommits": 1,
    })
    require_ready(repo)
    session = await _get_session(body.sessionId, identity) if body.sessionId else None
    if session and session["repoId"] != repo_id:
        raise HTTPException(404, "Conversation not found")
    llm = await resolve_llm(identity, body.llm)
    messages, sources = await build_prompt(repo, question, session["messages"] if session else [])

    async def events():
        yield {"type": "sources", "sources": sources}
        parts: list[str] = []
        try:
            async for text in stream_text(llm, messages):
                parts.append(text)
                yield {"type": "token", "text": text}
        except LLMError as exc:
            yield {"type": "error", "message": str(exc)}
            return
        answer = await clean_citations(repo_id, "".join(parts).strip())

        now = datetime.now(timezone.utc)
        message_id = str(uuid.uuid4())
        exchange = [
            {"id": str(uuid.uuid4()), "role": "user", "content": question, "createdAt": now},
            {"id": message_id, "role": "assistant", "content": answer, "sources": sources, "feedback": None, "createdAt": now},
        ]
        sessions = get_db().sessions
        if session:
            session_id = session["_id"]
            await sessions.update_one(
                {"_id": session_id}, {"$push": {"messages": {"$each": exchange}}, "$set": {"updatedAt": now}}
            )
        else:
            title = question if len(question) <= 60 else question[:57].rstrip() + "..."
            result = await sessions.insert_one({
                "repoId": repo_id, "ownerKey": identity.key, "title": title,
                "messages": exchange, "createdAt": now, "updatedAt": now,
            })
            session_id = result.inserted_id
        yield {"type": "done", "answer": answer, "messageId": message_id, "sessionId": str(session_id)}

    return sse(events())


@router.get("/repos/{repo_id}/sessions")
async def list_sessions(repo_id: str, identity: Identity = Depends(get_identity)):
    cursor = (
        get_db()
        .sessions.find({"repoId": repo_id, "ownerKey": identity.key}, {"title": 1, "updatedAt": 1})
        .sort("updatedAt", -1)
        .limit(50)
    )
    return {"sessions": [{"id": str(d["_id"]), "title": d["title"], "updatedAt": d["updatedAt"]} async for d in cursor]}


@router.get("/sessions/{session_id}")
async def read_session(session_id: str, identity: Identity = Depends(get_identity)):
    session = await _get_session(session_id, identity)
    return {"id": session_id, "repoId": session["repoId"], "title": session["title"], "messages": session["messages"]}


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str, identity: Identity = Depends(get_identity)):
    await get_db().sessions.delete_one({"_id": object_id(session_id), "ownerKey": identity.key})


@router.post("/feedback", status_code=204)
async def feedback(body: FeedbackRequest, identity: Identity = Depends(get_identity)):
    result = await get_db().sessions.update_one(
        {"_id": object_id(body.sessionId), "ownerKey": identity.key, "messages.id": body.messageId},
        {"$set": {"messages.$.feedback": "up" if body.liked else "down"}},
    )
    if not result.matched_count:
        raise HTTPException(404, "Message not found")
