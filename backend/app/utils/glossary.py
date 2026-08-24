from __future__ import annotations

import re


def protect_terms(text: str, terms: list[tuple[str, str]]) -> tuple[str, dict[str, str]]:
    """Replace glossary sources with placeholders so MT cannot mangle brand names."""
    if not text or not terms:
        return text, {}
    protected = text
    mapping: dict[str, str] = {}
    for index, (source, target) in enumerate(terms):
        source = (source or "").strip()
        target = (target or source).strip()
        if not source:
            continue
        token = f"⟪G{index}⟫"
        pattern = re.compile(re.escape(source), re.IGNORECASE)
        if pattern.search(protected):
            mapping[token] = target
            protected = pattern.sub(token, protected)
    return protected, mapping


def restore_terms(text: str, mapping: dict[str, str]) -> str:
    restored = text or ""
    for token, value in mapping.items():
        restored = restored.replace(token, value)
    return restored
