"""The AI providers a user can bring their own key for."""

from __future__ import annotations

from dataclasses import dataclass

import httpx


@dataclass(frozen=True)
class ProviderInfo:
    id: str
    label: str
    base_url: str
    default_model: str
    suggestions: tuple[str, ...]
    key_url: str
    key_placeholder: str
    note: str


PROVIDERS: dict[str, ProviderInfo] = {
    p.id: p
    for p in (
        ProviderInfo(
            id="gemini",
            label="Google Gemini",
            base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
            default_model="gemini-3.5-flash-lite",
            suggestions=("gemini-3.5-flash-lite", "gemini-3.8-flash"),
            key_url="https://aistudio.google.com/apikey",
            key_placeholder="AIza...",
            note="Has a free tier",
        ),
        ProviderInfo(
            id="openai",
            label="OpenAI",
            base_url="https://api.openai.com/v1",
            default_model="gpt-6-luna",
            suggestions=("gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-astra"),
            key_url="https://platform.openai.com/api-keys",
            key_placeholder="sk-...",
            note="Pay as you go",
        ),
        ProviderInfo(
            id="anthropic",
            label="Anthropic Claude",
            base_url="https://api.anthropic.com",
            default_model="claude-haiku-5-5",
            suggestions=("claude-haiku-5-5", "claude-sonnet-5-6", "claude-opus-5-6"),
            key_url="https://platform.claude.com/settings/keys",
            key_placeholder="sk-ant-...",
            note="Pay as you go",
        ),
    )
}

# Model families that cannot answer chat questions.
_NOT_CHAT = (
    "embedding", "tts", "whisper", "transcribe", "image", "audio", "realtime", "moderation",
    "dall-e", "sora", "veo", "imagen", "live", "aqa", "translate", "computer-use", "robotics",
)


class KeyRejected(Exception):
    """The provider did not accept the key."""


async def list_models(provider_id: str, api_key: str) -> list[str]:
    """List chat models for a key. Costs no tokens, so it doubles as the key check."""
    provider = PROVIDERS[provider_id]
    if provider_id == "anthropic":
        url = f"{provider.base_url}/v1/models?limit=100"
        headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01"}
    else:
        url = f"{provider.base_url.rstrip('/')}/models"
        headers = {"Authorization": f"Bearer {api_key}"}

    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(url, headers=headers)
    if response.status_code in (400, 401, 403):
        raise KeyRejected
    response.raise_for_status()

    ids = [m["id"].removeprefix("models/") for m in response.json().get("data", [])]
    if provider_id == "openai":
        ids = [i for i in ids if i.startswith(("gpt-", "o1", "o3", "o4", "chatgpt-"))]
    return sorted(i for i in ids if not any(word in i for word in _NOT_CHAT))
