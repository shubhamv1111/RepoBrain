"""Split source files into searchable chunks.

Together the chunks of a file cover every non-blank line, so nothing (imports,
constants, top-level code) is missing from search.
"""

from __future__ import annotations

import ast
import re
from typing import NamedTuple

CHUNK_LINES = 60
MAX_BLOCK_LINES = 120

_JS_BLOCKS = [
    (re.compile(r"^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)"), "class"),
    (re.compile(r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(\w+)"), "function"),
    (re.compile(r"^(?:export\s+)?(?:const|let|var)\s+(\w+)[^=]*=\s*(?:async\s*)?(?:function\b|\(|\w+\s*=>)"), "function"),
]


class Block(NamedTuple):
    kind: str
    name: str
    start: int  # 1-based, inclusive
    end: int


def _python_blocks(content: str) -> list[Block]:
    try:
        tree = ast.parse(content)
    except (SyntaxError, ValueError, RecursionError):
        return []
    blocks = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            start = min([node.lineno, *(d.lineno for d in node.decorator_list)])
            kind = "class" if isinstance(node, ast.ClassDef) else "function"
            blocks.append(Block(kind, node.name, start, node.end_lineno or node.lineno))
    return blocks


def _js_blocks(lines: list[str]) -> list[Block]:
    """Find top-level functions and classes by matching braces."""
    blocks = []
    i = 0
    while i < len(lines):
        found = next(((kind, m.group(1)) for rx, kind in _JS_BLOCKS if (m := rx.match(lines[i]))), None)
        if not found:
            i += 1
            continue
        depth, opened, end = 0, False, i
        for j in range(i, len(lines)):
            for ch in lines[j]:
                if ch in "{(":
                    depth += 1
                    opened = opened or ch == "{"
                elif ch in "})":
                    depth -= 1
            end = j
            if depth <= 0 and (opened or lines[j].rstrip().endswith(";")):
                break
        blocks.append(Block(found[0], found[1], i + 1, end + 1))
        i = end + 1
    return blocks


def count_symbols(content: str, language: str) -> int:
    """Count functions and classes, including Python methods."""
    if language == "python":
        try:
            nodes = ast.walk(ast.parse(content))
        except (SyntaxError, ValueError, RecursionError):
            return 0
        return sum(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) for n in nodes)
    if language in ("javascript", "typescript"):
        return len(_js_blocks(content.split("\n")))
    return 0


def parse_file(path: str, content: str, language: str) -> list[dict]:
    """Return chunks of {path, language, type, name, startLine, endLine, content}."""
    lines = content.split("\n")
    if language == "python":
        blocks = _python_blocks(content)
    elif language in ("javascript", "typescript"):
        blocks = _js_blocks(lines)
    else:
        blocks = []

    chunks: list[dict] = []

    def add(kind: str, name: str, start: int, end: int, size: int) -> None:
        for first in range(start, end + 1, size):
            last = min(first + size - 1, end)
            text = "\n".join(lines[first - 1 : last])
            if text.strip():
                chunks.append({
                    "path": path, "language": language, "type": kind, "name": name,
                    "startLine": first, "endLine": last, "content": text,
                })

    cursor = 1
    for block in blocks:
        add("code", "", cursor, block.start - 1, CHUNK_LINES)
        add(block.kind, block.name, block.start, block.end, MAX_BLOCK_LINES)
        cursor = block.end + 1
    add("code", "", cursor, len(lines), CHUNK_LINES)
    return chunks


def parse_files(files: list[dict]) -> list[dict]:
    return [chunk for f in files for chunk in parse_file(f["path"], f["content"], f["language"])]
