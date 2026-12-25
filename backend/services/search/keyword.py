"""BM25 keyword search tuned for code: splits camelCase and favours file and symbol names."""

from __future__ import annotations

import heapq
import math
import re
from collections import Counter, defaultdict

_WORD = re.compile(r"[A-Za-z]+|\d+")
_SNAKE = re.compile(r"[A-Za-z]+(?:_[A-Za-z]+)+")
_CAMEL = re.compile(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+")
_SIGN_IN = re.compile(r"(?i)\b(?:sign|log)[- ]?(?:in|on|up|out)\b")
_STOPWORDS = frozenset(
    "a an and are as at be by can do does explain find for from how i in is it its me of on or show "
    "tell that the there this to used using was what when where which who why with work works you".split()
)
# Words people ask with, and words the code tends to use.
_SYNONYMS = {
    "auth": ("login", "session", "token", "authenticat"),
    "authentication": ("auth", "login", "session"),
    "login": ("auth", "signin"),
    "database": ("db", "model", "schema"),
    "db": ("database",),
    "api": ("route", "router", "endpoint"),
    "endpoint": ("route", "router", "api"),
    "config": ("setting", "env"),
    "test": ("spec",),
    "payment": ("checkout", "billing", "stripe"),
}
_K1, _B, _NAME_WEIGHT = 1.4, 0.7, 4


def _stem(word: str) -> str:
    for suffix in ("ing", "ies", "ed", "es", "s"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            return word[: -len(suffix)] + ("y" if suffix == "ies" else "")
    return word


def tokenize(text: str) -> list[str]:
    tokens = []
    for word in _WORD.findall(text):
        parts = _CAMEL.findall(word)
        if len(parts) > 1:
            tokens.append(word.lower())
        tokens.extend(_stem(p.lower()) for p in parts if len(p) > 1)
    tokens.extend(name.replace("_", "").lower() for name in _SNAKE.findall(text))
    return [t for t in tokens if t not in _STOPWORDS]


def _joined_pairs(query: str) -> list[str]:
    """ "parse options" may be about parseOptions or parse_options, which are indexed as one word."""
    words = [w.lower() for w in _WORD.findall(query) if w.lower() not in _STOPWORDS]
    return [a + b for a, b in zip(words, words[1:])]


class KeywordIndex:
    def __init__(self, chunks: list[dict]):
        self._postings: dict[str, list[tuple[int, float]]] = defaultdict(list)
        self._lengths: list[int] = []
        for i, chunk in enumerate(chunks):
            counts = Counter(tokenize(chunk["content"]))
            self._lengths.append(sum(counts.values()))
            for token in tokenize(f"{chunk['path']} {chunk['name']}"):
                counts[token] += _NAME_WEIGHT
            for token, n in counts.items():
                self._postings[token].append((i, n))
        self._average = max(sum(self._lengths) / max(len(self._lengths), 1), 1)

    def search(self, query: str, limit: int) -> list[int]:
        """Return chunk positions, best match first."""
        weights: dict[str, float] = {}
        for token in tokenize(_SIGN_IN.sub(r"\g<0> login auth", query)):
            weights[token] = 1.0
        for token in list(weights):
            for other in _SYNONYMS.get(token, ()):
                weights.setdefault(_stem(other), 0.4)

        for pair in _joined_pairs(query):
            weights[pair] = 1.5

        scores: dict[int, float] = defaultdict(float)
        total = len(self._lengths)
        for token, weight in weights.items():
            postings = self._postings.get(token, ())
            idf = math.log(1 + (total - len(postings) + 0.5) / (len(postings) + 0.5))
            for i, n in postings:
                norm = _K1 * (1 - _B + _B * self._lengths[i] / self._average)
                scores[i] += weight * idf * n * (_K1 + 1) / (n + norm)
        return heapq.nlargest(limit, scores, key=scores.__getitem__)
