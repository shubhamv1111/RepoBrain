"""Signing in with GitHub: listing and reading the user's own repositories."""

import base64
import hmac
import os
import time

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from services import github_service as github
from tests.helpers import SECRET, add_repo, user


def seal(token, sub, secret=SECRET):
    iv = os.urandom(12)
    key = hmac.digest(secret.encode(), b"repobrain-github-token", "sha256")
    return base64.urlsafe_b64encode(iv + AESGCM(key).encrypt(iv, token.encode(), sub.encode())).decode().rstrip("=")


def github_user(token="gho_mine", sub="github:1", sealed=None):
    claims = {"sub": sub, "aud": "repobrain-api", "exp": time.time() + 60, "gh": sealed or seal(token, sub)}
    return {"Authorization": f"Bearer {jwt.encode(claims, SECRET, 'HS256')}"}


def repo(name, private=False):
    return {"owner": {"login": "me"}, "name": name, "private": private, "size": 5, "stargazers_count": 0,
            "description": None, "language": "Python", "pushed_at": "2026-01-01T00:00:00Z"}


@pytest.fixture
def fake_github(monkeypatch):
    """GitHub with one public and one private repository; only gho_mine may see the private one."""
    jobs = []
    state = {"public": repo("public"), "secret": repo("secret", private=True)}

    def handle(request):
        token = request.headers.get("authorization", "").removeprefix("Bearer ")
        if token == "gho_revoked":
            return httpx.Response(401)
        if request.url.path == "/user/repos":
            page = int(request.url.params["page"])
            link = '<https://api.github.com/user/repos?per_page=100&page=2>; rel="next", <https://api.github.com/user/repos?per_page=100&page=2>; rel="last"'
            return httpx.Response(200, json=[list(state.values())[page - 1]], headers={"link": link, "x-oauth-scopes": "read:user, repo"})
        found = state.get(request.url.path.rsplit("/", 1)[-1])
        if not found or (found["private"] and token != "gho_mine"):
            return httpx.Response(404)
        return httpx.Response(200, json=found)

    monkeypatch.setattr(github, "_client", lambda: httpx.AsyncClient(base_url=github.API, transport=httpx.MockTransport(handle)))
    monkeypatch.setattr("routers.repos.pipeline.start_indexing", lambda repo_id, owner, name, token, llm: jobs.append((name, token)))
    return state, jobs


async def test_lists_every_page_of_the_users_repos(api, fake_github):
    data = (await api.get("/github/repos", headers=github_user())).json()
    assert data["connected"] and data["privateAccess"]
    assert [(r["name"], r["private"]) for r in data["repos"]] == [("public", False), ("secret", True)]


async def test_without_a_usable_token_nothing_is_listed(api, fake_github):
    stolen = seal("gho_mine", "github:1")
    for headers in ({}, user(), github_user("gho_revoked"), github_user(sub="github:2", sealed=stolen), github_user(sealed="junk")):
        data = (await api.get("/github/repos", headers=headers)).json()
        assert data["connected"] is False and data["repos"] == []


async def test_private_repo_needs_no_extra_token_and_stays_private(api, fake_github):
    _, jobs = fake_github
    added = await api.post("/repos", json={"repoUrl": "me/secret"}, headers=github_user(sub="github:50"))
    assert added.status_code == 202 and jobs == [("secret", "gho_mine")]
    path = f"/repos/{added.json()['repoId']}/overview"
    assert (await api.get(path, headers=user("github:50"))).status_code == 200
    assert (await api.get(path, headers=user("github:51"))).status_code == 404
    assert (await api.post("/repos", json={"repoUrl": "me/secret"}, headers=user("github:51"))).status_code == 400

    from database import get_db
    assert "gho_mine" not in str([d async for d in get_db().repos.find()])


async def test_public_links_work_even_when_the_github_sign_in_ended(api, fake_github):
    _, jobs = fake_github
    assert (await api.post("/repos", json={"repoUrl": "me/public"}, headers=github_user("gho_revoked"))).status_code == 202
    assert jobs == [("public", None)]  # public code is cloned without anyone's token


async def test_a_public_copy_never_receives_private_code(api, fake_github):
    _, jobs = fake_github
    repo_id = await add_repo(owner="me", name="secret")
    response = await api.post(f"/repos/{repo_id}/reindex", json={}, headers=github_user())
    assert response.status_code == 400 and "private now" in response.json()["detail"] and not jobs
