"""Pick the right model for a request, stream its answer, explain its failures."""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import AsyncIterator

from fastapi import HTTPException
from langchain_core.messages import BaseMessage

from config import get_settings
from database import get_db
from models.requests import LLMChoice
from security import Identity, decrypt
from services.llm.providers import PROVIDERS

log = logging.getLogger("repobrain.llm")


class LLMError(Exception):
    """An AI failure with a message that is safe and useful to show the user."""


@dataclass
class ResolvedLLM:
    provider: str
    models: list[str]  # tried in order
    api_key: str = field(repr=False)
    identity: Identity


async def resolve_llm(identity: Identity, choice: LLMChoice | None) -> ResolvedLLM:
    """Request choice first, then the user's saved settings, then the built-in model."""
    saved: dict = {}
    if identity.signed_in:
        saved = await get_db().user_settings.find_one({"_id": identity.user_id}) or {}

    provider = choice.provider if choice else saved.get("active", "default")
    model = choice.model if choice else None

    if provider == "default":
        settings = get_settings()
        if not settings.freemodel_api_key:
            raise HTTPException(503, "The built-in AI is not configured. Add your own API key in Settings.")
        wanted = model or saved.get("defaultModel")
        models = settings.default_models
        if wanted in models:
            models = [wanted, *[m for m in models if m != wanted]]
        return ResolvedLLM("default", models, settings.freemodel_api_key, identity)

    entry = saved.get("keys", {}).get(provider, {})
    if choice and choice.apiKey:
        api_key = choice.apiKey.strip()
    elif entry.get("key"):
        api_key = decrypt(entry["key"])
    else:
        raise HTTPException(400, f"Add your {PROVIDERS[provider].label} API key in Settings first.")
    model = model or entry.get("model") or PROVIDERS[provider].default_model
    return ResolvedLLM(provider, [model], api_key, identity)


def warm_up() -> None:
    """Load the library behind the built-in AI ahead of the first question."""
    import langchain_openai  # noqa: F401


def _build(llm: ResolvedLLM, model: str):
    """Create the chat model. The libraries take seconds to load, so only the one in use is."""
    # Sampling options are left out on purpose: several current models reject them.
    common = {"model": model, "api_key": llm.api_key, "timeout": 90, "max_retries": 1}
    if llm.provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(max_tokens=4096, **common)
    from langchain_openai import ChatOpenAI

    if llm.provider == "default":
        return ChatOpenAI(base_url=get_settings().default_llm_base_url, max_tokens=1500, **common)
    return ChatOpenAI(base_url=PROVIDERS[llm.provider].base_url, max_tokens=4096, **common)


async def _count_default_use(identity: Identity) -> None:
    """Keep one visitor from using up the shared monthly quota."""
    limit = get_settings().default_daily_limit
    now = datetime.now(timezone.utc)
    # A guest id is easy to reset, so the address counts too, with room for shared networks.
    for who, allowed in ((identity.key, limit), (f"ip:{identity.ip}", limit * 4)):
        doc = await get_db().usage.find_one_and_update(
            {"_id": f"{now:%Y-%m-%d}:{who}"},
            {"$inc": {"count": 1}, "$setOnInsert": {"expiresAt": now + timedelta(days=2)}},
            upsert=True,
            return_document=True,
        )
        if doc["count"] > allowed:
            raise LLMError(
                "You have reached today's free limit. Add your own API key in Settings to keep going "
                "(Google Gemini has a free tier)."
            )


def _explain(exc: Exception, llm: ResolvedLLM) -> str:
    status = getattr(exc, "status_code", None)
    if llm.provider == "default":
        if status in (402, 429):
            return "The free built-in AI is out of quota right now. Add your own API key in Settings, or try later."
        return "The built-in AI is busy right now. Please try again in a moment."
    label, model = PROVIDERS[llm.provider].label, llm.models[0]
    if status in (401, 403):
        return f"{label} rejected your API key. Check it in Settings."
    if status == 404:
        return f"{label} does not offer the model “{model}” for your key. Pick another one in Settings."
    if status == 429:
        return f"Your {label} account hit its rate limit or has no credit left."
    if status == 400:
        return f"{label} could not run this request with “{model}”. Check the key and model in Settings."
    return f"{label} did not respond. Please try again."


def _text(content) -> str:
    if isinstance(content, str):
        return content
    return "".join(p.get("text", "") for p in content if isinstance(p, dict) and p.get("type") == "text")


async def stream_text(llm: ResolvedLLM, messages: list[BaseMessage]) -> AsyncIterator[str]:
    """Yield answer text. Moves to the next model only while nothing has been sent yet."""
    if llm.provider == "default":
        await _count_default_use(llm.identity)

    last_error: Exception | None = None
    for model in llm.models:
        started = False
        try:
            chat = await asyncio.to_thread(_build, llm, model)
            async for chunk in chat.astream(messages):
                if text := _text(chunk.content):
                    started = True
                    yield text
            if started:
                return
        except Exception as exc:
            # Log the type only: provider messages can echo parts of a key.
            log.warning("%s/%s failed: %s %s", llm.provider, model, type(exc).__name__, getattr(exc, "status_code", ""))
            last_error = exc
            if started:
                raise LLMError("The answer was cut off. Please try again.") from None
    if last_error is None:
        raise LLMError("The model returned an empty answer. Please try again.")
    raise LLMError(_explain(last_error, llm)) from None


async def complete(llm: ResolvedLLM, messages: list[BaseMessage]) -> str:
    return "".join([part async for part in stream_text(llm, messages)])
