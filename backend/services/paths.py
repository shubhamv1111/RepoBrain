"""Tell the code that does the work from the files around it."""

import re

_FOLDERS = r"tests?|__tests__|specs?|fixtures|mocks?|__mocks__|e2e|examples?|samples?|demos?|docs?|benchmarks?|\.github"
TEST = re.compile(r"(?:^|/)(?:tests?|__tests__|specs?|fixtures|examples?|mocks?)/|(?:^|/)test_|[._-](?:test|spec)\.|(?:^|/)conftest\.py$")
_SUPPORT = re.compile(rf"(?:^|/)(?:{_FOLDERS})/|(?:^|/)test_|[._-](?:test|spec|stories)(?:-d)?\.|(?:^|/)conftest\.py$|\.config\.[cm]?[jt]s$|\.d\.[cm]?ts$", re.I)


def is_support(path: str) -> bool:
    """Tests, examples, docs, type declarations and tool configuration."""
    return bool(_SUPPORT.search(path))
