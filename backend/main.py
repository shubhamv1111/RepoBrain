"""RepoBrain API entry point."""

import ssl_setup  # noqa: F401  (use the OS certificate store; must load first)

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from database import close_db, connect_db, prepare_db
from routers import chat, insights, repos, settings
from services.llm.client import warm_up

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
log = logging.getLogger("repobrain")


@asynccontextmanager
async def lifespan(_: FastAPI):
    await connect_db()
    # Slow preparations run in the background, so the server answers straight away.
    tasks = [asyncio.create_task(prepare_db()), asyncio.create_task(asyncio.to_thread(warm_up))]
    yield
    for task in tasks:
        task.cancel()
    await close_db()


app = FastAPI(title="RepoBrain API", version="2.0.0", lifespan=lifespan)


@app.middleware("http")
async def catch_unhandled_errors(request: Request, call_next):
    """Turn crashes into JSON inside the CORS layer, so browsers can read them."""
    try:
        return await call_next(request)
    except Exception:
        log.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse({"detail": "Something went wrong on the server"}, status_code=500)


app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type", "X-Guest-Id"],
    max_age=86400,
)

for module in (repos, chat, insights, settings):
    app.include_router(module.router, prefix="/api")


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "repobrain-api"}
