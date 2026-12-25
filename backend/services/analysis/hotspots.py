"""The biggest files, and the files that recent commits keep changing."""

from collections import Counter

from services.ingestion.cloner import NOT_CODE
from services.paths import is_support


def analyze_hotspots(files: list[dict], commits: list[dict]) -> dict:
    code = [f for f in files if f["language"] not in NOT_CODE]
    largest = sorted((f for f in code if not is_support(f["path"])), key=lambda f: -f["lines"])[:10]

    indexed = {f["path"] for f in code}  # lock files and changelogs change with every release
    changes = Counter(path for c in commits for path in c["files"] if path in indexed)
    return {
        "largestFiles": [{"filePath": f["path"], "value": f["lines"]} for f in largest],
        "mostChanged": [{"filePath": p, "value": n} for p, n in changes.most_common(10)],
        "commitsAnalysed": len(commits),
    }
