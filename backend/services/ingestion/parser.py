"""Split source files into searchable chunks.

Together the chunks of a file cover every non-blank line, so nothing (imports,
constants, top-level code) is missing from search.
"""

from __future__ import annotations

import ast
import re
from typing import NamedTuple

CHUNK_LINES = 60
MAX_BLOCK_LINES = 80
_MIN_PART_LINES = 20  # tiny neighbouring methods share a chunk

_JS_BLOCKS = [
    (re.compile(r"^(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+(\w+)"), "class"),
    (re.compile(r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(\w+)"), "function"),
    (re.compile(r"^(?:export\s+)?(?:const|let|var)\s+(\w+)[^=]*=\s*(?:async\s*)?(?:function\b|\(|\w+\s*=>)"), "function"),
]

_JS_METHOD = re.compile(
    r"^\s*(?:(?:public|private|protected|static|async|get|set|override|abstract)\s+)*\*?\s*([#\w$]+)\s*(?:<[^>(]*>)?\("
)
_JS_NOT_METHOD = {"if", "for", "while", "switch", "catch", "return", "function", "super", "new", "await"}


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


def _python_methods(content: str, block: Block) -> list[tuple[int, str]]:
    for node in ast.parse(content).body:
        if isinstance(node, ast.ClassDef) and node.end_lineno == block.end:
            return [
                (min([m.lineno, *(d.lineno for d in m.decorator_list)]), m.name)
                for m in node.body
                if isinstance(m, (ast.FunctionDef, ast.AsyncFunctionDef))
            ]
    return []


def _js_methods(lines: list[str], block: Block) -> list[tuple[int, str]]:
    body = range(block.start + 1, block.end)  # 1-based lines between the braces
    first = next((lines[n - 1] for n in body if lines[n - 1].strip()), "")
    level = len(first) - len(first.lstrip())  # text inside template strings can be indented less
    if not level:
        return []
    methods = []
    for n in body:
        text = lines[n - 1]
        if len(text) - len(text.lstrip()) != level or not text.rstrip().endswith(("{", "(", ",")):
            continue
        match = _JS_METHOD.match(text)
        if not match or match.group(1) in _JS_NOT_METHOD:
            continue
        start = n  # keep the comment above a method with it
        while start - 1 > block.start and lines[start - 2].strip().startswith(("*", "/*", "//", "@")):
            start -= 1
        methods.append((start, match.group(1)))
    return methods


def _split_class(block: Block, methods: list[tuple[int, str]]) -> list[Block]:
    """Cut a long class where its methods begin, so each part can be found by name."""
    parts: list[Block] = []
    start, names = block.start, []
    for line, name in methods:
        if line - start >= _MIN_PART_LINES:
            parts.append(Block(block.kind, ".".join(filter(None, [block.name, ", ".join(names)])), start, line - 1))
            start, names = line, []
        names.append(name)
    parts.append(Block(block.kind, ".".join(filter(None, [block.name, ", ".join(names)])), start, block.end))
    return parts


def count_symbols(content: str, language: str) -> int:
    """Count functions, classes and their methods."""
    if language == "python":
        try:
            nodes = ast.walk(ast.parse(content))
        except (SyntaxError, ValueError, RecursionError):
            return 0
        return sum(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)) for n in nodes)
    if language in ("javascript", "typescript"):
        lines = content.split("\n")
        blocks = _js_blocks(lines)
        return len(blocks) + sum(len(_js_methods(lines, b)) for b in blocks if b.kind == "class")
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
        parts = [block]
        if block.kind == "class" and block.end - block.start >= CHUNK_LINES:
            methods = _python_methods(content, block) if language == "python" else _js_methods(lines, block)
            parts = _split_class(block, methods)
        for part in parts:
            add(part.kind, part.name, part.start, part.end, MAX_BLOCK_LINES)
        cursor = block.end + 1
    add("code", "", cursor, len(lines), CHUNK_LINES)
    return chunks


def parse_files(files: list[dict]) -> list[dict]:
    return [chunk for f in files for chunk in parse_file(f["path"], f["content"], f["language"])]
