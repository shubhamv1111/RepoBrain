"""Clone a repository and read its text files and recent commits."""

from __future__ import annotations

import os
import shutil
import stat
import tempfile
from pathlib import Path

from git import GitCommandError, Repo

IGNORE_DIRS = {
    ".git", "node_modules", "bower_components", "vendor", "dist", "build", "out", "target", "coverage",
    ".next", ".nuxt", ".turbo", ".cache", ".idea", ".vscode",
    "__pycache__", "venv", ".venv", "env", "site-packages",
}
IGNORE_FILES = {"package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "go.sum"}
IGNORE_SUFFIXES = (".lock", ".min.js", ".min.css", ".map", ".svg", ".pdf", ".ipynb", ".csv", ".log")

MAX_FILE_BYTES = 300 * 1024
MAX_FILES = 4000
COMMIT_DEPTH = 50

LANGUAGES = {
    ".py": "python", ".js": "javascript", ".mjs": "javascript", ".cjs": "javascript", ".jsx": "javascript",
    ".ts": "typescript", ".tsx": "typescript", ".vue": "vue", ".svelte": "svelte",
    ".java": "java", ".go": "go", ".rs": "rust", ".rb": "ruby", ".php": "php", ".c": "c", ".h": "c",
    ".cpp": "cpp", ".cc": "cpp", ".hpp": "cpp", ".cs": "csharp", ".swift": "swift", ".kt": "kotlin",
    ".scala": "scala", ".r": "r", ".dart": "dart", ".lua": "lua", ".ex": "elixir", ".exs": "elixir",
    ".html": "html", ".css": "css", ".scss": "scss", ".json": "json", ".yaml": "yaml", ".yml": "yaml",
    ".xml": "xml", ".md": "markdown", ".mdx": "markdown", ".sh": "bash", ".bash": "bash",
    ".sql": "sql", ".graphql": "graphql", ".toml": "toml", ".ini": "ini", ".cfg": "ini", ".tf": "terraform",
}
# Shown in the tree, but not counted as a repository's programming languages.
NOT_CODE = {"text", "markdown", "json", "yaml", "xml", "toml", "ini"}


class CloneError(Exception):
    """Cloning failed; the message is safe to show."""


def detect_language(filename: str) -> str:
    if filename.lower().startswith("dockerfile"):
        return "dockerfile"
    return LANGUAGES.get(os.path.splitext(filename)[1].lower(), "text")


def clone_repo(owner: str, name: str, token: str | None = None) -> tuple[str, Repo]:
    """Shallow-clone into a temporary folder that the caller must clean up."""
    login = f"x-access-token:{token}@" if token else ""
    clone_dir = tempfile.mkdtemp(prefix="repobrain_")
    try:
        repo = Repo.clone_from(
            f"https://{login}github.com/{owner}/{name}.git",
            clone_dir,
            depth=COMMIT_DEPTH,
            single_branch=True,
            env={"GIT_TERMINAL_PROMPT": "0", "GIT_LFS_SKIP_SMUDGE": "1"},
        )
        return clone_dir, repo
    except GitCommandError:
        # The original message contains the clone URL, and with it the token.
        cleanup_clone(clone_dir)
        raise CloneError("Could not clone this repository. Check the link and your access.") from None


def collect_files(clone_dir: str) -> list[dict]:
    """Return {path, content, language, lines} for every readable source file."""
    files: list[dict] = []
    for folder, subfolders, names in os.walk(clone_dir):
        subfolders[:] = sorted(d for d in subfolders if d not in IGNORE_DIRS)
        for filename in sorted(names):
            if filename in IGNORE_FILES or filename.lower().endswith(IGNORE_SUFFIXES):
                continue
            path = Path(folder, filename)
            # A symlink could point at files on this server.
            if path.is_symlink() or path.stat().st_size > MAX_FILE_BYTES:
                continue
            data = path.read_bytes()
            if b"\0" in data:
                continue
            content = data.decode("utf-8", errors="replace").replace("\r\n", "\n")
            if not content.strip():
                continue
            files.append({
                "path": path.relative_to(clone_dir).as_posix(),
                "content": content,
                "language": detect_language(filename),
                "lines": content.rstrip("\n").count("\n") + 1,
            })
            if len(files) >= MAX_FILES:
                return files
    return files


def read_commits(repo: Repo) -> list[dict]:
    """Return recent commits, newest first, with the files each one changed."""
    raw = repo.git.log(f"-n{COMMIT_DEPTH}", "--name-only", "--format=%x00%h%x1f%an%x1f%aI%x1f%P%x1f%s")
    commits = []
    for block in raw.split("\0")[1:]:
        header, _, names = block.partition("\n")
        sha, author, date, parents, message = header.split("\x1f", 4)
        # The oldest commit of a shallow clone looks like it added every file.
        files = [n for n in names.split("\n") if n.strip()] if parents else []
        commits.append({"hash": sha, "author": author, "date": date, "message": message[:200], "files": files[:100]})
    return commits


def cleanup_clone(clone_dir: str) -> None:
    def make_writable(func, path, _):  # git marks its files read-only on Windows
        os.chmod(path, stat.S_IWRITE)
        func(path)

    try:
        shutil.rmtree(clone_dir, onerror=make_writable)
    except OSError:
        pass
