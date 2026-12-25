"""Static checks. Every finding says what is wrong, why it matters and how to fix it."""

from __future__ import annotations

import ast
import re
from typing import NamedTuple

MAX_ISSUES = 200
MAX_PER_RULE = 40


class Rule(NamedTuple):
    id: str
    severity: str
    title: str
    advice: str
    pattern: re.Pattern | None = None
    languages: tuple[str, ...] = ()  # empty means every language
    in_tests: bool = False


_JS = ("javascript", "typescript", "vue", "svelte")

RULES = [
    Rule("private_key", "HIGH", "Private key committed",
         "Anyone with repository access can use it. Revoke the key and load it from a secret store.",
         re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"), in_tests=True),
    Rule("hardcoded_secret", "HIGH", "Possible hardcoded secret",
         "Credentials in code leak through git history. Move the value to an environment variable and rotate it.",
         re.compile(r"""(?i)\b[\w-]*(?:password|passwd|secret|api_?key|access_?token|auth_?token)\b["']?\s*[:=]\s*["']([^"'\s]{8,})["']""")),
    Rule("eval", "HIGH", "Runs text as code with eval()",
         "If user input reaches it, an attacker can run code. Use a parser such as json.loads or ast.literal_eval.",
         re.compile(r"(?<![\w.])eval\s*\("), ("python", *_JS, "php", "ruby")),
    Rule("tls_off", "HIGH", "Certificate checks disabled",
         "Traffic can be read or changed in transit. Fix the certificate instead of skipping verification.",
         re.compile(r"verify\s*=\s*False|rejectUnauthorized\s*:\s*false|InsecureSkipVerify\s*:\s*true")),
    Rule("merge_conflict", "HIGH", "Unresolved merge conflict",
         "The file still contains conflict markers. Resolve them and commit again.",
         re.compile(r"^(?:<{7} |>{7} )"), in_tests=True),
    Rule("shell_true", "MEDIUM", "Shell command built from a string",
         "Input in the command can run other commands. Pass a list of arguments and drop shell=True.",
         re.compile(r"shell\s*=\s*True|os\.system\("), ("python",)),
    Rule("raw_html", "MEDIUM", "Inserts raw HTML",
         "Unsanitised content allows cross-site scripting. Render text normally or sanitise it first.",
         re.compile(r"dangerouslySetInnerHTML|\.innerHTML\s*=(?!=)|v-html="), _JS),
    Rule("swallowed_error", "MEDIUM", "Error silently ignored", "Failures here leave no trace. Log the error or handle it."),
    Rule("large_function", "MEDIUM", "Very long function", "Long functions are hard to test and change. Split it into smaller steps."),
    Rule("large_file", "LOW", "Very large file", "It probably has several responsibilities. Consider splitting it by topic."),
    Rule("todo", "LOW", "TODO left in code", "Unfinished work. Finish it or move it to the issue tracker.",
         re.compile(r"(?:#|//|/\*|<!--)\s*(?:TODO|FIXME|HACK|XXX)\b")),
]
_BY_ID = {r.id: r for r in RULES}
_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
_PLACEHOLDER = re.compile(r"(?i)example|your|change|placeholder|dummy|sample|test|xxx|\.\.\.|\*\*\*|<.*>|\$\{|process\.env|getenv")
_TEST_PATH = re.compile(r"(?:^|/)(?:tests?|__tests__|spec|fixtures|examples?|mocks?)/|(?:^|/)test_|[._](?:test|spec)\.|conftest\.py$")
_NOT_SOURCE = {"markdown", "text", "json", "css", "scss", "html"}


def _python_checks(content: str) -> list[tuple[str, int, str]]:
    try:
        tree = ast.parse(content)
    except (SyntaxError, ValueError, RecursionError):
        return []
    found = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            length = (node.end_lineno or node.lineno) - node.lineno + 1
            if length > 100:
                found.append(("large_function", node.lineno, f"{node.name}() is {length} lines long"))
        elif isinstance(node, ast.ExceptHandler) and len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
            broad = node.type is None or (isinstance(node.type, ast.Name) and node.type.id in ("Exception", "BaseException"))
            if broad:
                found.append(("swallowed_error", node.lineno, "except block that only passes"))
    return found


def detect_issues(files: list[dict]) -> dict:
    """Return {counts, items}; counts cover everything, items are capped."""
    found: list[tuple[str, str, int, str]] = []
    for f in files:
        path, language, content = f["path"], f["language"], f["content"]
        is_test = bool(_TEST_PATH.search(path))
        prose = language in _NOT_SOURCE

        for rule in RULES:
            if not rule.pattern or (is_test and not rule.in_tests):
                continue
            if rule.languages and language not in rule.languages:
                continue
            if prose and rule.id not in ("private_key", "merge_conflict"):
                continue
            for number, line in enumerate(content.split("\n"), 1):
                if len(line) > 1000 or not (match := rule.pattern.search(line)):
                    continue
                if rule.id == "hardcoded_secret":
                    if _PLACEHOLDER.search(line):
                        continue
                    detail = line.replace(match.group(1), "••••••")  # never store the secret itself
                else:
                    if not rule.in_tests and rule.id != "todo" and line[: match.start()].count('"') % 2:
                        continue  # inside a string, so it is text and not code
                    detail = line
                found.append((rule.id, path, number, detail.strip()[:160]))

        if is_test:
            continue
        if language == "python":
            found += [(rule_id, path, line, detail) for rule_id, line, detail in _python_checks(content)]
        if not prose and language not in ("yaml", "xml", "toml", "ini", "sql") and f["lines"] > 800:
            found.append(("large_file", path, 1, f"{f['lines']} lines"))

    counts = {"HIGH": 0, "MEDIUM": 0, "LOW": 0}
    per_rule: dict[str, int] = {}
    items = []
    for rule_id, path, line, detail in sorted(found, key=lambda x: (_ORDER[_BY_ID[x[0]].severity], x[0], x[1], x[2])):
        rule = _BY_ID[rule_id]
        counts[rule.severity] += 1
        per_rule[rule_id] = per_rule.get(rule_id, 0) + 1
        if per_rule[rule_id] <= MAX_PER_RULE and len(items) < MAX_ISSUES:
            items.append({
                "rule": rule_id, "severity": rule.severity, "title": rule.title, "advice": rule.advice,
                "filePath": path, "line": line, "detail": detail,
            })
    return {"counts": counts, "items": items}
