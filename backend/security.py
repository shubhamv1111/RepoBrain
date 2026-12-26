"""Who is calling, and encryption for the secrets they save."""

from __future__ import annotations

import base64
import hmac
import re
import uuid
from dataclasses import dataclass, field

import jwt
from cryptography.exceptions import InvalidTag
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import Header, HTTPException, Request

from config import get_settings

_GUEST_ID = re.compile(r"^[0-9a-fA-F-]{36}$")


@dataclass(frozen=True)
class Identity:
    """A signed-in user, or a guest known only by a random browser id."""

    key: str
    ip: str
    user_id: str | None = None
    # From signing in with GitHub. It lives in the session and is never stored here.
    github_token: str | None = field(default=None, repr=False)

    @property
    def signed_in(self) -> bool:
        return self.user_id is not None


def guest_key(guest_id: str | None) -> str | None:
    return f"guest:{guest_id}" if guest_id and _GUEST_ID.match(guest_id) else None


def _unseal_github_token(sealed: str | None, secret: str, user_id: str) -> str | None:
    """Open the GitHub token that frontend/lib/github-token.ts encrypted for this user."""
    if not sealed:
        return None
    try:
        data = base64.urlsafe_b64decode(sealed + "=" * (-len(sealed) % 4))
        key = hmac.digest(secret.encode(), b"repobrain-github-token", "sha256")
        return AESGCM(key).decrypt(data[:12], data[12:], user_id.encode()).decode()
    except (ValueError, InvalidTag):
        return None  # sealed with an older secret: the user is asked to connect GitHub again


def get_identity(
    request: Request,
    authorization: str | None = Header(default=None),
    x_guest_id: str | None = Header(default=None),
) -> Identity:
    ip = request.client.host if request.client else "unknown"

    if authorization and authorization.startswith("Bearer "):
        secret = get_settings().backend_jwt_secret
        if not secret:
            raise HTTPException(503, "Sign-in is not configured on the server (BACKEND_JWT_SECRET)")
        try:
            claims = jwt.decode(
                authorization[7:],
                secret,
                algorithms=["HS256"],
                audience="repobrain-api",
                options={"require": ["exp", "sub", "aud"]},
            )
        except jwt.PyJWTError:
            raise HTTPException(401, "Your session has expired. Please sign in again.") from None
        user_id = claims["sub"]
        github_token = _unseal_github_token(claims.get("gh"), secret, user_id)
        return Identity(key=f"user:{user_id}", ip=ip, user_id=user_id, github_token=github_token)

    # No usable guest id means a fresh one, so nobody can read shared "anonymous" data.
    return Identity(key=guest_key(x_guest_id) or f"guest:{uuid.uuid4()}", ip=ip)


def _fernet() -> Fernet:
    key = get_settings().encryption_key
    if not key:
        raise HTTPException(503, "Saving keys is not configured on the server (ENCRYPTION_KEY)")
    return Fernet(key.encode())


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode()).decode()


def decrypt(value: str) -> str:
    try:
        return _fernet().decrypt(value.encode()).decode()
    except InvalidToken:
        raise HTTPException(400, "Your saved API key can no longer be read. Please add it again.") from None
