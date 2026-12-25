"""Build a file-level import graph, with a layout the frontend can draw directly."""

from __future__ import annotations

import posixpath
import re
from collections import defaultdict

MAX_NODES = 400
MAX_MAP_NODES = 30  # more than this cannot be read at once
_MAX_COLUMN = 10

_PY_IMPORT = re.compile(r"^[ \t]*(?:from[ \t]+(\.*[\w.]*)[ \t]+import[ \t]+(\([^)]*\)|[^\n#]+)|import[ \t]+([\w., \t]+))", re.M)
_JS_IMPORT = re.compile(
    r"""(?:^|[;\s])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[;\s])import\s*['"]([^'"]+)['"]|"""
    r"""\b(?:import|require)\(\s*['"]([^'"]+)['"]\s*\)"""
)
_JS_ENDINGS = ("", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".vue", ".svelte",
               "/index.ts", "/index.tsx", "/index.js", "/index.jsx")


def _python_targets(content: str, path: str, paths: set[str]) -> set[str]:
    folder = posixpath.dirname(path)

    def find(base: str) -> str | None:
        return next((c for c in (f"{base}.py", f"{base}/__init__.py") if c in paths), None)

    def resolve(module: str) -> str | None:
        """Look for a module next to this file, then in each parent folder."""
        relative = module.replace(".", "/")
        here = folder
        while True:
            if hit := find(posixpath.join(here, relative)):
                return hit
            if not here:
                return find(f"src/{relative}")
            here = posixpath.dirname(here)

    targets = set()
    for match in _PY_IMPORT.finditer(content):
        module, names, plain = match.groups()
        if plain:
            targets.update(resolve(p.split(" as ")[0].strip()) for p in plain.split(",") if p.strip())
            continue
        imported = [n.split(" as ")[0].strip() for n in names.strip("() \n").split(",")]
        imported = [n for n in imported if n.isidentifier()]
        dots = len(module) - len(module.lstrip("."))
        if dots:
            base = folder
            for _ in range(dots - 1):
                base = posixpath.dirname(base)
            base = posixpath.join(base, module.lstrip(".").replace(".", "/")).rstrip("/")
            hits = [find(posixpath.join(base, n)) for n in imported]
            targets.update(h for h in hits if h)
            if not any(hits):
                targets.add(find(base))
        else:
            hits = [resolve(f"{module}.{n}") for n in imported]  # from package import module
            targets.update(h for h in hits if h)
            if not any(hits):
                targets.add(resolve(module))
    return {t for t in targets if t and t != path}


def _js_targets(content: str, path: str, paths: set[str]) -> set[str]:
    folder = posixpath.dirname(path)
    parts = path.split("/")
    targets = set()
    for match in _JS_IMPORT.finditer(content):
        spec = next(g for g in match.groups() if g)
        if spec.startswith("."):
            bases = [posixpath.normpath(posixpath.join(folder, spec))]
        elif spec.startswith(("@/", "~/")):
            # The alias usually means the app root or its src folder, wherever that is.
            roots = ["/".join(parts[:i]) for i in range(len(parts) - 1, -1, -1)]
            bases = [posixpath.join(r, s, spec[2:]) for r in roots for s in ("", "src")]
        else:
            continue
        candidates = (c for b in bases for e in _JS_ENDINGS for c in (b + e, re.sub(r"\.m?js$", ".ts", b) + e))
        if hit := next((c for c in candidates if c in paths), None):
            targets.add(hit)
    targets.discard(path)
    return targets


def find_imports(files: list[dict]) -> dict[str, set[str]]:
    """Map each file to the repository files it imports."""
    paths = {f["path"] for f in files}
    graph = {}
    for f in files:
        if f["language"] == "python":
            graph[f["path"]] = _python_targets(f["content"], f["path"], paths)
        elif f["language"] in ("javascript", "typescript", "vue", "svelte"):
            graph[f["path"]] = _js_targets(f["content"], f["path"], paths)
    return graph


def _layout(nodes: list[str], edges: list[tuple[str, str]]) -> dict[str, dict]:
    """Place importers left of what they import, and keep connected files near each other."""
    outgoing, incoming = defaultdict(list), defaultdict(list)
    for a, b in edges:
        outgoing[a].append(b)
        incoming[b].append(a)

    # Drop edges that close a cycle, then rank by the longest path.
    state: dict[str, int] = {}
    order: list[str] = []
    forward: dict[str, list[str]] = defaultdict(list)

    def visit(node: str) -> None:
        state[node] = 1
        for nxt in outgoing[node]:
            if state.get(nxt) == 1:
                continue
            forward[node].append(nxt)
            if nxt not in state:
                visit(nxt)
        state[node] = 2
        order.append(node)

    for node in sorted(nodes, key=lambda n: (len(incoming[n]), n)):
        if node not in state:
            visit(node)

    rank = dict.fromkeys(nodes, 0)
    for node in reversed(order):
        for nxt in forward[node]:
            rank[nxt] = max(rank[nxt], rank[node] + 1)

    columns = defaultdict(list)
    for node in sorted(nodes):
        columns[rank[node]].append(node)
    place = {n: i for column in columns.values() for i, n in enumerate(column)}
    for _ in range(4):
        for r in sorted(columns):
            def centre(n: str) -> float:
                near = [place[m] for m in (*incoming[n], *outgoing[n])]
                return sum(near) / len(near) if near else place[n]

            columns[r].sort(key=centre)
            place.update({n: i for i, n in enumerate(columns[r])})

    positions, x = {}, 0
    for r in sorted(columns):
        # Split tall columns, so the picture stays wide enough to read.
        column = columns[r]
        parts = -(-len(column) // _MAX_COLUMN)
        for part in range(parts):
            group = column[part::parts]
            for i, node in enumerate(group):
                positions[node] = {"x": x, "y": int((i - (len(group) - 1) / 2) * 72)}
            x += 250
    return positions


def build_dependency_graph(files: list[dict], imports: dict[str, set[str]]) -> dict:
    edges = [(a, b) for a, targets in imports.items() for b in sorted(targets)]
    uses, used_by = defaultdict(int), defaultdict(int)
    for a, b in edges:
        uses[a] += 1
        used_by[b] += 1

    connected = sorted({n for e in edges for n in e}, key=lambda n: (-(uses[n] + used_by[n]), n))
    kept = connected[:MAX_NODES]
    on_map = set(kept[:MAX_MAP_NODES])
    known = set(kept)
    edges = [(a, b) for a, b in edges if a in known and b in known]
    positions = _layout(sorted(on_map), [(a, b) for a, b in edges if a in on_map and b in on_map])
    lines = {f["path"]: f["lines"] for f in files}

    return {
        "totalConnected": len(connected),
        "nodes": [
            {
                "id": n,
                "label": n.rsplit("/", 1)[-1],
                "folder": posixpath.dirname(n),
                "lines": lines.get(n, 0),
                "uses": uses[n],
                "usedBy": used_by[n],
                "position": positions.get(n),  # only the most connected files are on the map
            }
            for n in kept
        ],
        "edges": [{"source": a, "target": b} for a, b in edges],
    }
