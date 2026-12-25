"""AI model settings: choose a provider, test a key, save it for signed-in users."""

from __future__ import annotations

import httpx
from fastapi import APIRouter, Depends, HTTPException

from config import get_settings
from database import get_db
from models.requests import ActiveProviderRequest, CustomProvider, SaveKeyRequest, TestKeyRequest
from security import Identity, decrypt, encrypt, get_identity
from services.llm.providers import PROVIDERS, KeyRejected, list_models

router = APIRouter(prefix="/settings/llm", tags=["settings"])


def _require_user(identity: Identity = Depends(get_identity)) -> Identity:
    if not identity.signed_in:
        raise HTTPException(401, "Sign in to save this to your account.")
    return identity


async def _saved(identity: Identity) -> dict:
    if not identity.signed_in:
        return {}
    return await get_db().user_settings.find_one({"_id": identity.user_id}) or {}


async def _write(identity: Identity, update: dict) -> None:
    await get_db().user_settings.update_one({"_id": identity.user_id}, update, upsert=True)


@router.get("")
async def read_settings(identity: Identity = Depends(get_identity)):
    """Available providers and the caller's choices. Saved keys are shown as a hint only."""
    settings, saved = get_settings(), await _saved(identity)
    keys = saved.get("keys", {})
    return {
        "signedIn": identity.signed_in,
        "active": saved.get("active", "default"),
        "default": {
            "available": bool(settings.freemodel_api_key),
            "models": settings.default_models,
            "model": saved.get("defaultModel") or settings.default_model,
            "dailyLimit": settings.default_daily_limit,
        },
        "providers": [
            {
                "id": p.id,
                "label": p.label,
                "note": p.note,
                "keyUrl": p.key_url,
                "keyPlaceholder": p.key_placeholder,
                "defaultModel": p.default_model,
                "suggestions": p.suggestions,
                "savedKeyHint": keys.get(p.id, {}).get("hint"),
                "model": keys.get(p.id, {}).get("model"),
            }
            for p in PROVIDERS.values()
        ],
    }


@router.put("/active", status_code=204)
async def set_active(body: ActiveProviderRequest, identity: Identity = Depends(_require_user)):
    fields: dict = {"active": body.provider}
    if body.provider == "default":
        if body.model:
            if body.model not in get_settings().default_models:
                raise HTTPException(400, "The built-in AI does not offer this model.")
            fields["defaultModel"] = body.model
    elif not (await _saved(identity)).get("keys", {}).get(body.provider):
        raise HTTPException(400, f"Save your {PROVIDERS[body.provider].label} API key first.")
    await _write(identity, {"$set": fields})


@router.put("/keys/{provider}", status_code=204)
async def save_key(provider: CustomProvider, body: SaveKeyRequest, identity: Identity = Depends(_require_user)):
    """Save a key (encrypted), a model, or both. Saving makes the provider active."""
    api_key = (body.apiKey or "").strip()
    if not api_key and not (await _saved(identity)).get("keys", {}).get(provider):
        raise HTTPException(400, "Enter an API key first.")
    fields = {"active": provider, f"keys.{provider}.model": (body.model or "").strip() or None}
    if api_key:
        fields |= {f"keys.{provider}.key": encrypt(api_key), f"keys.{provider}.hint": f"••••{api_key[-4:]}"}
    await _write(identity, {"$set": fields})


@router.delete("/keys/{provider}", status_code=204)
async def delete_key(provider: CustomProvider, identity: Identity = Depends(_require_user)):
    update: dict = {"$unset": {f"keys.{provider}": ""}}
    if (await _saved(identity)).get("active") == provider:
        update["$set"] = {"active": "default"}
    await _write(identity, update)


@router.post("/test")
async def test_key(body: TestKeyRequest, identity: Identity = Depends(get_identity)):
    """Check a key, typed or saved, and list the models it can use. Spends no tokens."""
    label = PROVIDERS[body.provider].label
    api_key = (body.apiKey or "").strip()
    if not api_key:
        entry = (await _saved(identity)).get("keys", {}).get(body.provider)
        if not entry:
            raise HTTPException(400, "Enter an API key first.")
        api_key = decrypt(entry["key"])
    if not api_key.isascii() or not api_key.isprintable():
        raise HTTPException(400, f"{label} rejected this key. Check that you copied all of it.")
    try:
        return {"models": await list_models(body.provider, api_key)}
    except KeyRejected:
        raise HTTPException(400, f"{label} rejected this key. Check that you copied all of it.") from None
    except httpx.HTTPError:
        raise HTTPException(502, f"Could not reach {label}. Please try again.") from None
