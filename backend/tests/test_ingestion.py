import pytest

from services.github_service import RepoUnavailable, parse_repo_url
from services.ingestion.parser import count_symbols, parse_file

PYTHON = '''import os
from a import b

LIMIT = 3


@cached
def load(
    path,
) -> str:
    return path


class Store:
    def get(self):
        return LIMIT
'''

TYPESCRIPT = '''import x from "./x";

export default function Page({
  id,
}: Props) {
  return <p>{id}</p>;
}

export const add = (a: number, b: number) => a + b;

const LAST = 1;
'''


@pytest.mark.parametrize("url", [
    "https://github.com/psf/requests",
    "http://www.github.com/psf/requests/",
    "github.com/psf/requests.git",
    "https://github.com/psf/requests/tree/main/src",
    "psf/requests",
])
def test_repo_links(url):
    assert parse_repo_url(url) == ("psf", "requests")


@pytest.mark.parametrize("url", ["", "https://gitlab.com/a/b", "https://github.com/only", "--upload-pack=x/y", "a/.."])
def test_bad_repo_links(url):
    with pytest.raises(RepoUnavailable):
        parse_repo_url(url)


@pytest.mark.parametrize("content,language", [(PYTHON, "python"), (TYPESCRIPT, "typescript"), (PYTHON, "ruby")])
def test_chunks_cover_every_line(content, language):
    lines = content.split("\n")
    covered = {n for c in parse_file("f", content, language) for n in range(c["startLine"], c["endLine"] + 1)}
    assert {i for i, line in enumerate(lines, 1) if line.strip()} <= covered


def test_python_blocks_keep_decorators_and_multiline_signatures():
    load = next(c for c in parse_file("f.py", PYTHON, "python") if c["name"] == "load")
    assert load["content"].startswith("@cached") and load["content"].endswith("return path")
    assert count_symbols(PYTHON, "python") == 3


def test_js_blocks():
    chunks = {c["name"]: c for c in parse_file("f.tsx", TYPESCRIPT, "typescript")}
    assert (chunks["Page"]["startLine"], chunks["Page"]["endLine"]) == (3, 7)
    assert (chunks["add"]["startLine"], chunks["add"]["endLine"]) == (9, 9)
