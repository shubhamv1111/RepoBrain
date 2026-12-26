"""Shared by the tests that call the API."""

import time
import uuid
from datetime import datetime, timezone

import jwt

SECRET = "test-secret-that-is-long-enough-for-hs256"


def user(sub="github:1", secret=SECRET, aud="repobrain-api", ttl=60):
    token = jwt.encode({"sub": sub, "aud": aud, "exp": time.time() + ttl}, secret, "HS256")
    return {"Authorization": f"Bearer {token}"}


async def add_repo(**fields):
    from database import get_db

    now = datetime.now(timezone.utc)
    doc = {"owner": "o", "name": uuid.uuid4().hex, "status": "ready", "isPublic": True, "ownerId": None, "createdAt": now, **fields}
    return str((await get_db().repos.insert_one(doc)).inserted_id)
