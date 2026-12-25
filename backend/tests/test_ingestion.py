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


def test_long_classes_split_by_method():
    body = "\n".join(f"    step({i});" for i in range(30))
    js = "class Command {\n" + "".join(f"  /** About {n}. */\n  {n}(a, b) {{\n{body}\n  }}\n\n" for n in ("parse", "help", "run")) + "}\n"
    py = "class Command:\n" + "".join(f"    def {n}(self):\n" + "        x = 1\n" * 30 for n in ("parse", "help", "run"))
    for path, code, language in (("a.js", js, "javascript"), ("a.py", py, "python")):
        chunks = [c for c in parse_file(path, code, language) if c["type"] == "class"]
        assert [c["name"] for c in chunks if c["name"] != "Command"] == ["Command.parse", "Command.help", "Command.run"]
        assert "help" in chunks[-2]["content"].split("\n")[0 if language == "python" else 1]
        for before, after in zip(chunks, chunks[1:]):
            assert after["startLine"] == before["endLine"] + 1
    assert count_symbols(js, "javascript") == count_symbols(py, "python") == 4
