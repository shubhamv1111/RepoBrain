"""Look up a repository on GitHub before spending time cloning it."""

from __future__ import annotations

import logging
import re

import httpx

from config import get_settings

log = logging.getLogger("repobrain.github")

MAX_REPO_MB = 500

_REPO_URL = re.compile(
    r"^(?:(?:https?://)?(?:www\.)?github\.com/)?([A-Za-z0-9][A-Za-z0-9-]*)/([A-Za-z0-9._-]+?)(?:\.git)?(?:[/?#].*)?$"
)


class RepoUnavailable(ValueError):
    """The repository cannot be indexed; the message says why."""


def parse_repo_url(value: str) -> tuple[str, str]:
    """Return (owner, name) from a GitHub link or an owner/name pair."""
    match = _REPO_URL.match(value.strip())
    if not match or match.group(2) in (".", ".."):
        raise RepoUnavailable("Enter a GitHub repository link, like https://github.com/owner/repo")
    return match.group(1), match.group(2)


_rejected_tokens: set[str] = set()  # expired server tokens, so each costs only one failed request


async def fetch_repo_info(owner: str, name: str, user_token: str | None = None) -> dict:
    """Return owner, name, private, description and stars, or raise RepoUnavailable."""
    server_token = get_settings().github_token
    if server_token in _rejected_tokens:
        server_token = ""
    async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:

        async def lookup(token: str | None) -> httpx.Response:
            headers = {"Accept": "application/vnd.github+json"}
            if token:
                headers["Authorization"] = f"Bearer {token}"
            return await client.get(f"https://api.github.com/repos/{owner}/{name}", headers=headers)

        try:
            response = await lookup(user_token or server_token)
            if response.status_code == 401 and user_token:
                raise RepoUnavailable("GitHub rejected this access token. Check that it has not expired.")
            if response.status_code == 401 and server_token:
                log.warning("GITHUB_TOKEN was rejected by GitHub. Replace it to get the higher rate limit.")
                _rejected_tokens.add(server_token)
                response = await lookup(None)
        except httpx.HTTPError:
            raise RepoUnavailable("Could not reach GitHub. Please try again.") from None

    if response.status_code == 404:
        raise RepoUnavailable("Repository not found. If it is private, add a GitHub access token.")
    if response.status_code in (403, 429):
        raise RepoUnavailable("GitHub's rate limit was reached. Please try again in a few minutes.")
    if response.status_code != 200:
        raise RepoUnavailable("GitHub could not return this repository. Please try again.")

    data = response.json()
    if data["private"] and not user_token:
        # Our own token can see it, the visitor has not shown that they can.
        raise RepoUnavailable("Repository not found. If it is private, add a GitHub access token.")
    if data.get("size", 0) > MAX_REPO_MB * 1024:
        raise RepoUnavailable(f"This repository is larger than {MAX_REPO_MB} MB, which is too big to index.")

    return {
        "owner": data["owner"]["login"],
        "name": data["name"],
        "private": data["private"],
        "description": data.get("description") or "",
        "stars": data.get("stargazers_count", 0),
    }
