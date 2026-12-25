"""Find which files import each other."""

from __future__ import annotations

import posixpath
import re
from collections import Counter

from services.paths import is_support

MAX_NODES = 400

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


def build_dependency_graph(files: list[dict], imports: dict[str, set[str]]) -> dict:
    """List connected files, the ones that most others rely on first, and the links between them."""
    edges = [(a, b) for a, targets in imports.items() for b in sorted(targets)]
    uses, used_by = Counter(a for a, _ in edges), Counter(b for _, b in edges)
    lines = {f["path"]: f["lines"] for f in files}

    ranked = sorted({n for e in edges for n in e}, key=lambda n: (is_support(n), -used_by[n], -uses[n], n))
    kept = set(ranked[:MAX_NODES])
    return {
        "totalConnected": len(ranked),
        "nodes": [
            {"id": n, "lines": lines.get(n, 0), "uses": uses[n], "usedBy": used_by[n], "support": is_support(n)}
            for n in ranked[:MAX_NODES]
        ],
        "edges": [{"source": a, "target": b} for a, b in edges if a in kept and b in kept],
    }
