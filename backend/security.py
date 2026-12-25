"""Who is calling, and encryption for the secrets they save."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass

import jwt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Header, HTTPException, Request

from config import get_settings

_GUEST_ID = re.compile(r"^[0-9a-fA-F-]{36}$")


@dataclass(frozen=True)
class Identity:
    """A signed-in user, or a guest known only by a random browser id."""

    key: str
    ip: str
    user_id: str | None = None

    @property
    def signed_in(self) -> bool:
        return self.user_id is not None


def guest_key(guest_id: str | None) -> str | None:
    return f"guest:{guest_id}" if guest_id and _GUEST_ID.match(guest_id) else None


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
        return Identity(key=f"user:{claims['sub']}", ip=ip, user_id=claims["sub"])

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
