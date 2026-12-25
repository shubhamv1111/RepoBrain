"""Meaning-based search: all-MiniLM-L6-v2 running locally, vectors kept in ChromaDB.

It needs no API key. Every caller treats it as optional, because the index is
built in the background and may not exist (yet, or after a disk wipe).
"""

from __future__ import annotations

import logging
import threading
from functools import lru_cache

from config import get_settings

log = logging.getLogger("repobrain.semantic")

_BATCH = 64
_MAX_CHUNKS = 3000  # about two minutes of CPU; larger repositories rely on keyword search
_build_lock = threading.Lock()


@lru_cache(maxsize=1)
def _client():
    import chromadb  # slow import, so only when needed

    return chromadb.PersistentClient(path=get_settings().chroma_persist_dir)


@lru_cache(maxsize=1)
def _model():
    from chromadb.utils.embedding_functions import ONNXMiniLM_L6_V2

    return ONNXMiniLM_L6_V2()


def _name(repo_id: str, version: str) -> str:
    return f"repo_{repo_id}_{version}"


def build_index(repo_id: str, version: str, chunks: list[dict]) -> bool:
    """Embed all chunks. Blocking, so run it in a thread. Returns False when skipped."""
    if not get_settings().semantic_search or not chunks or len(chunks) > _MAX_CHUNKS:
        return False
    with _build_lock:  # one at a time keeps the CPU usable for requests
        client, model = _client(), _model()
        delete_index(repo_id)
        collection = client.create_collection(
            _name(repo_id, version), embedding_function=None, metadata={"hnsw:space": "cosine"}
        )
        for start in range(0, len(chunks), _BATCH):
            batch = chunks[start : start + _BATCH]
            collection.add(
                ids=[str(start + i) for i in range(len(batch))],
                embeddings=model([f"{c['path']} {c['name']}\n{c['content']}" for c in batch]),
            )
    return True


def search(repo_id: str, version: str, query: str, limit: int) -> list[int]:
    """Return chunk positions, best match first; empty when there is no index."""
    if not get_settings().semantic_search:
        return []
    try:
        collection = _client().get_collection(_name(repo_id, version), embedding_function=None)
        result = collection.query(query_embeddings=_model()([query]), n_results=limit, include=[])
        return [int(i) for i in result["ids"][0]]
    except Exception as exc:
        log.info("Semantic index not available for %s: %s", repo_id, type(exc).__name__)
        return []


def has_index(repo_id: str, version: str) -> bool:
    if not get_settings().semantic_search:
        return True  # nothing to rebuild
    return any(c.name == _name(repo_id, version) for c in _client().list_collections())


def delete_index(repo_id: str) -> None:
    if not get_settings().semantic_search:
        return
    client = _client()
    for collection in client.list_collections():
        if collection.name.startswith(f"repo_{repo_id}_"):
            client.delete_collection(collection.name)
