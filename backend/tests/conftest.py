"""The API on a throwaway database on a local MongoDB (its tests are skipped if there is none)."""

import uuid

import httpx
import pymongo
import pytest
import pytest_asyncio
from cryptography.fernet import Fernet

import config
from tests.helpers import SECRET

LOCAL = "mongodb://127.0.0.1:27017"


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def api():
    try:
        pymongo.MongoClient(LOCAL, serverSelectionTimeoutMS=800).admin.command("ping")
    except pymongo.errors.PyMongoError:
        pytest.skip("needs MongoDB on localhost")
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
    await database.prepare_db()
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app), base_url="http://test/api") as client:
        yield client
    await database._client.drop_database(name)
    await database.close_db()
    patch.undo()
