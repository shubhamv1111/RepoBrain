"""Ask GitHub about a repository before cloning it, and which ones a user has."""

from __future__ import annotations

import asyncio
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


API = "https://api.github.com"
MAX_LISTED_PAGES = 5  # of 100 repositories each
NOT_FOUND = "Repository not found. If it is private, connect GitHub and include your private repositories."

_rejected_tokens: set[str] = set()  # expired server tokens, so each costs only one failed request


class GitHubSignInExpired(Exception):
    """The user took the access back, or GitHub ended it."""


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=API, timeout=15, follow_redirects=True)


def _headers(token: str | None) -> dict:
    return {"Accept": "application/vnd.github+json"} | ({"Authorization": f"Bearer {token}"} if token else {})


async def list_user_repos(token: str) -> dict:
    """The repositories this GitHub user can open, latest work first."""

    async def page(client: httpx.AsyncClient, number: int) -> httpx.Response:
        params = {"per_page": 100, "sort": "pushed", "page": number}
        response = await client.get("/user/repos", params=params, headers=_headers(token))
        if response.status_code == 401:
            raise GitHubSignInExpired
        if response.status_code in (403, 429):
            raise RepoUnavailable("GitHub's rate limit was reached. Please try again in a few minutes.")
        if response.status_code != 200:
            raise RepoUnavailable("GitHub could not list your repositories. Please try again.")
        return response

    try:
        async with _client() as client:
            first = await page(client, 1)
            last = re.search(r"[?&]page=(\d+)[^>]*>; rel=\"last\"", first.headers.get("link", ""))
            total = int(last.group(1)) if last else 1
            rest = await asyncio.gather(*(page(client, n) for n in range(2, min(total, MAX_LISTED_PAGES) + 1)))
    except httpx.HTTPError:
        raise RepoUnavailable("Could not reach GitHub. Please try again.") from None

    scopes = {scope.strip() for scope in first.headers.get("x-oauth-scopes", "").split(",")}
    return {
        "privateAccess": "repo" in scopes,
        "more": total > MAX_LISTED_PAGES,
        "repos": [
            {
                "owner": repo["owner"]["login"],
                "name": repo["name"],
                "description": repo.get("description") or "",
                "private": repo["private"],
                "language": repo.get("language"),
                "pushedAt": repo.get("pushed_at"),
                "empty": repo.get("size", 0) == 0,
            }
            for response in (first, *rest)
            for repo in response.json()
        ],
    }


async def fetch_repo_info(owner: str, name: str, user_token: str | None = None, account_token: str | None = None) -> dict:
    """Return owner, name, private, description and stars, or raise RepoUnavailable.

    `user_token` was typed in for this repository, so it has to work. `account_token` comes from
    signing in with GitHub; if it does not help, the repository may still be public.
    """
    server_token = get_settings().github_token
    if server_token in _rejected_tokens:
        server_token = ""
    try:
        async with _client() as client:

            async def lookup(token: str | None) -> httpx.Response:
                return await client.get(f"/repos/{owner}/{name}", headers=_headers(token))

            response = await lookup(user_token or account_token or server_token)
            callers_own = bool(user_token or account_token)
            if response.status_code == 401 and user_token:
                raise RepoUnavailable("GitHub rejected this access token. Check that it has not expired.")
            if account_token and not user_token and response.status_code != 200:
                callers_own = False
                response = await lookup(server_token)
            if response.status_code == 401 and server_token and not callers_own:
                log.warning("GITHUB_TOKEN was rejected by GitHub. Replace it to get the higher rate limit.")
                _rejected_tokens.add(server_token)
                response = await lookup(None)
    except httpx.HTTPError:
        raise RepoUnavailable("Could not reach GitHub. Please try again.") from None

    if response.status_code == 404:
        raise RepoUnavailable("Repository not found. Check that the token can read it." if user_token else NOT_FOUND)
    if response.status_code in (403, 429):
        raise RepoUnavailable("GitHub's rate limit was reached. Please try again in a few minutes.")
    if response.status_code != 200:
        raise RepoUnavailable("GitHub could not return this repository. Please try again.")

    data = response.json()
    if data["private"] and not callers_own:
        # Our own token can see it, the visitor has not shown that they can.
        raise RepoUnavailable(NOT_FOUND)
    if data.get("size", 0) > MAX_REPO_MB * 1024:
        raise RepoUnavailable(f"This repository is larger than {MAX_REPO_MB} MB, which is too big to index.")

    return {
        "owner": data["owner"]["login"],
        "name": data["name"],
        "private": data["private"],
        "description": data.get("description") or "",
        "stars": data.get("stargazers_count", 0),
    }
