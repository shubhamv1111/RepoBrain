"""The biggest files, and the files that recent commits keep changing."""

from collections import Counter

from services.ingestion.cloner import NOT_CODE


def analyze_hotspots(files: list[dict], commits: list[dict]) -> dict:
    code = [f for f in files if f["language"] not in NOT_CODE]
    largest = sorted(code, key=lambda f: -f["lines"])[:10]

    indexed = {f["path"] for f in files}
    changes = Counter(path for c in commits for path in c["files"] if path in indexed)
    return {
        "largestFiles": [{"filePath": f["path"], "value": f["lines"]} for f in largest],
        "mostChanged": [{"filePath": p, "value": n} for p, n in changes.most_common(10)],
        "commitsAnalysed": len(commits),
    }
