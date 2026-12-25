from services.analysis.architecture import _parse, folder_diagram
from services.analysis.dependency import build_dependency_graph, find_imports
from services.analysis.issues import detect_issues
from services.search.keyword import KeywordIndex, tokenize


def make(path, content, language):
    return {"path": path, "content": content, "language": language, "lines": content.count("\n") + 1}


def test_python_imports():
    files = [
        make("backend/main.py", "import os, config\nfrom routers import chat, repos\nfrom services.rag import (\n  chain,\n)", "python"),
        make("backend/config.py", "", "python"),
        make("backend/routers/chat.py", "from ..config import x\nfrom . import repos", "python"),
        make("backend/routers/repos.py", "from config import y", "python"),
        make("backend/services/rag/chain.py", "", "python"),
    ]
    graph = find_imports(files)
    assert graph["backend/main.py"] == {
        "backend/config.py", "backend/routers/chat.py", "backend/routers/repos.py", "backend/services/rag/chain.py"
    }
    assert graph["backend/routers/chat.py"] == {"backend/config.py", "backend/routers/repos.py"}
    assert graph["backend/routers/repos.py"] == {"backend/config.py"}


def test_js_imports():
    files = [
        make("web/app/page.tsx", 'import { a,\n b } from "@/lib/api";\nimport "../styles";\nconst x = import("./lazy");\nimport React from "react";', "typescript"),
        make("web/lib/api.ts", "", "typescript"),
        make("web/styles/index.ts", "", "typescript"),
        make("web/app/lazy.tsx", 'export * from "./page"', "typescript"),
    ]
    graph = find_imports(files)
    assert graph["web/app/page.tsx"] == {"web/lib/api.ts", "web/styles/index.ts", "web/app/lazy.tsx"}
    result = build_dependency_graph(files, graph)  # page and lazy import each other: must not loop
    assert len(result["nodes"]) == 4 and len(result["edges"]) == 4
    assert folder_diagram(graph).startswith("flowchart TD")


def test_issues_have_real_lines_and_hide_secrets():
    files = [
        make("app.py", 'import os\nAPI_KEY = "sk-live-abcdef123456"\ntry:\n    x()\nexcept Exception:\n    pass\n', "python"),
        make("config.py", 'api_key = "your-key-goes-here"\nmodel.eval()\n', "python"),
        make("tests/test_app.py", 'password = "hunter2hunter2"\n', "python"),
    ]
    items = detect_issues(files)["items"]
    assert [(i["rule"], i["filePath"], i["line"]) for i in items] == [
        ("hardcoded_secret", "app.py", 2), ("swallowed_error", "app.py", 5)
    ]
    assert "sk-live" not in items[0]["detail"]


def test_keyword_search():
    assert "user" in tokenize("getUserName") and "getusername" in tokenize("getUserName")
    chunks = [
        {"path": "a.py", "name": "", "content": "print the invoice total"},
        {"path": "auth/login.py", "name": "sign_in", "content": "check password and create session"},
    ]
    assert KeywordIndex(chunks).search("how does authentication work?", 5)[0] == 1
    assert KeywordIndex(chunks).search("zzz", 5) == []


def test_summary_parsing():
    summary, diagram = _parse('SUMMARY:\nIt works.\n\nDIAGRAM:\n```mermaid\nflowchart TD\n  A["x"] --> B["y"]\n```')
    assert summary == "It works." and diagram.startswith("flowchart TD") and "`" not in diagram
    assert _parse("SUMMARY: Only text")[1] is None
