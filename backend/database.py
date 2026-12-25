"""Async MongoDB connection."""

from __future__ import annotations

import logging
import uuid

import ssl_setup  # noqa: F401  (must run before pymongo creates TLS contexts)
from fastapi import HTTPException
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from config import get_settings

log = logging.getLogger("repobrain")

WORKER = uuid.uuid4().hex  # this process

_client: AsyncIOMotorClient | None = None
_db: AsyncIOMotorDatabase | None = None


async def connect_db() -> None:
    """Open the connection. The driver connects on first use, so this returns at once."""
    global _client, _db
    settings = get_settings()
    options: dict = {"serverSelectionTimeoutMS": 30_000, "minPoolSize": 2}
    if settings.mongodb_tls_insecure:
        log.warning("MONGODB_TLS_INSECURE is on: MongoDB certificates are not verified")
        options["tlsAllowInvalidCertificates"] = True

    _client = AsyncIOMotorClient(settings.mongodb_uri, tz_aware=True, **options)
    _db = _client.get_default_database(default="repobrain")


async def prepare_db() -> None:
    """Create indexes and close jobs that a restart interrupted. Runs beside the first requests."""
    try:
        await _create_indexes(get_db())
        # Jobs run in this process, so one started by another process was interrupted.
        await get_db().repos.update_many(
            {"status": {"$nin": ["ready", "failed"]}, "worker": {"$ne": WORKER}},
            {"$set": {"status": "failed", "error": "Indexing was interrupted. Please try again."}},
        )
        log.info("Connected to MongoDB")
    except Exception as exc:  # the driver keeps retrying, so the API can still start
        log.error("MongoDB is not reachable: %s", exc)


async def _create_indexes(db: AsyncIOMotorDatabase) -> None:
    await db.files.create_index([("repoId", 1), ("path", 1)], unique=True)
    await db.sessions.create_index([("repoId", 1), ("ownerKey", 1), ("updatedAt", -1)])
    await db.repos.create_index("savedBy")
    await db.usage.create_index("expiresAt", expireAfterSeconds=0)


async def close_db() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
    _client = _db = None


def get_db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise HTTPException(503, "Database is not connected")
    return _db
