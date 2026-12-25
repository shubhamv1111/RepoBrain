"""API tests against a throwaway database on a local MongoDB (skipped if there is none)."""

import time
import uuid
from datetime import datetime, timezone

import httpx
import jwt
import pymongo
import pytest
import pytest_asyncio
from cryptography.fernet import Fernet

import config

LOCAL = "mongodb://127.0.0.1:27017"
SECRET = "test-secret-that-is-long-enough-for-hs256"


def _mongo_running():
    try:
        pymongo.MongoClient(LOCAL, serverSelectionTimeoutMS=800).admin.command("ping")
        return True
    except pymongo.errors.PyMongoError:
        return False


pytestmark = pytest.mark.skipif(not _mongo_running(), reason="needs MongoDB on localhost")


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def api():
    name = f"repobrain_test_{uuid.uuid4().hex[:8]}"
    settings = config.Settings(
        _env_file=None, mongodb_uri=f"{LOCAL}/{name}", encryption_key=Fernet.generate_key().decode(),
        backend_jwt_secret=SECRET, freemodel_api_key="builtin-key-value", semantic_search=False,
    )
    patch = pytest.MonkeyPatch()
    for module in ("database", "security", "services.llm.client", "routers.settings", "services.search.semantic"):
        patch.setattr(f"{module}.get_settings", lambda: settings)
    import database
    from main import app

    await database.connect_db()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url="http://test/api") as client:
        yield client
    await database._client.drop_database(name)
    await database.close_db()
    patch.undo()


def user(sub="github:1", secret=SECRET, aud="repobrain-api", ttl=60):
    token = jwt.encode({"sub": sub, "aud": aud, "exp": time.time() + ttl}, secret, "HS256")
    return {"Authorization": f"Bearer {token}"}


async def add_repo(**fields):
    from database import get_db

    now = datetime.now(timezone.utc)
    doc = {"owner": "o", "name": uuid.uuid4().hex, "status": "ready", "isPublic": True, "ownerId": None, "createdAt": now, **fields}
    return str((await get_db().repos.insert_one(doc)).inserted_id)


@pytest.mark.parametrize("bad", [
    {"secret": "another-secret-that-is-long-enough-too"}, {"aud": "other"}, {"ttl": -5},
])
async def test_forged_or_expired_tokens_are_rejected(api, bad):
    assert (await api.get("/settings/llm", headers=user(**bad))).status_code == 401


async def test_saved_keys_are_encrypted_and_never_returned(api):
    from database import get_db

    key = "AIza-secret-value-9876"
    assert (await api.put("/settings/llm/keys/gemini", json={"apiKey": key}, headers=user())).status_code == 204
    response = await api.get("/settings/llm", headers=user())
    gemini = next(p for p in response.json()["providers"] if p["id"] == "gemini")
    assert response.json()["active"] == "gemini" and gemini["savedKeyHint"] == "••••9876"
    assert key not in response.text and "builtin-key-value" not in response.text
    assert key not in str(await get_db().user_settings.find_one({"_id": "github:1"}))

    # Changing only the model keeps the key
    await api.put("/settings/llm/keys/gemini", json={"model": "gemini-x"}, headers=user())
    from security import Identity
    from services.llm.client import resolve_llm

    llm = await resolve_llm(Identity(key="user:github:1", ip="x", user_id="github:1"), None)
    assert (llm.provider, llm.models, llm.api_key) == ("gemini", ["gemini-x"], key)
    assert key not in repr(llm)

    other = (await api.get("/settings/llm", headers=user("github:2"))).json()
    assert other["active"] == "default" and not any(p["savedKeyHint"] for p in other["providers"])

    await api.delete("/settings/llm/keys/gemini", headers=user())
    assert (await api.get("/settings/llm", headers=user())).json()["active"] == "default"


async def test_guests_cannot_save(api):
    assert (await api.put("/settings/llm/keys/openai", json={"apiKey": "sk-1"})).status_code == 401
    assert (await api.put("/settings/llm/active", json={"provider": "default"})).status_code == 401


async def test_private_repos_are_hidden_from_others(api):
    repo_id = await add_repo(isPublic=False, ownerId="user:github:1", schema=2, metrics={})
    assert (await api.get(f"/repos/{repo_id}/overview", headers=user())).status_code == 200
    for headers in ({}, user("github:2")):
        assert (await api.get(f"/repos/{repo_id}/overview", headers=headers)).status_code == 404
        listed = (await api.get("/repos", headers=headers)).json()["repos"]
        assert repo_id not in [r["id"] for r in listed]


async def test_chat_streams_saves_and_stays_private(api, monkeypatch):
    from database import get_db

    async def answer(llm, messages):
        assert "def login" in messages[-1].content
        for part in ("See [[app/[id]/auth.py:1-2]] ", "and [[ghost.py:1-2]]."):
            yield part

    monkeypatch.setattr("routers.chat.stream_text", answer)
    repo_id = await add_repo(schema=2, version="1", metrics={"files": 1, "lines": 2}, recentCommits=[])
    await get_db().files.insert_one(
        {"repoId": repo_id, "path": "app/[id]/auth.py", "content": "def login():\n    pass", "language": "python", "lines": 2}
    )
    me, stranger = {"X-Guest-Id": str(uuid.uuid4())}, {"X-Guest-Id": str(uuid.uuid4())}
    response = await api.post(f"/repos/{repo_id}/query", json={"query": "login?"}, headers=me)
    import json

    events = [json.loads(line[6:]) for line in response.text.split("\n") if line.startswith("data: ")]
    assert [e["type"] for e in events] == ["sources", "token", "token", "done"]
    assert events[-1]["answer"] == "See [[app/[id]/auth.py:1-2]] and `ghost.py`."

    session = events[-1]["sessionId"]
    assert len((await api.get(f"/sessions/{session}", headers=me)).json()["messages"]) == 2
    assert (await api.get(f"/sessions/{session}", headers=stranger)).status_code == 404
    assert (await api.get(f"/repos/{repo_id}/sessions", headers=stranger)).json() == {"sessions": []}
    rating = {"messageId": events[-1]["messageId"], "sessionId": session, "liked": True}
    assert (await api.post("/feedback", json=rating, headers=stranger)).status_code == 404
    assert (await api.post("/feedback", json=rating, headers=me)).status_code == 204


async def test_repos_from_older_versions_ask_for_a_reindex(api):
    repo_id = await add_repo(metrics={"filesIndexed": 3})
    assert (await api.get(f"/repos/{repo_id}/overview")).json()["needsReindex"] is True
    assert (await api.get(f"/repos/{repo_id}/insights")).status_code == 409


async def test_daily_limit(api, monkeypatch):
    from security import Identity
    from services.llm import client

    monkeypatch.setattr(client.get_settings(), "default_daily_limit", 2)
    identity = Identity(key="guest:limit", ip="1.2.3.4")
    await client._count_default_use(identity)
    await client._count_default_use(identity)
    with pytest.raises(client.LLMError):
        await client._count_default_use(identity)
