"""Deterministic text preprocessing and domain signal helpers for job risk and skill matching."""

from __future__ import annotations

import re
from typing import Iterable

WHITESPACE_RE = re.compile(r"\s+")
HTML_TAG_RE = re.compile(r"<[^>]+>")

SUSPICIOUS_PHRASES = (
    "wire transfer",
    "gift card",
    "registration fee",
    "training fee",
    "verification fee",
    "telegram",
    "whatsapp",
    "no interview",
    "no experience needed",
    "instant payout",
    "personal checking account",
    "cashier check",
    "crypto wallet",
    "ssn",
    "routing number",
)

COMMON_TECH_SKILLS = [
    "python",
    "typescript",
    "javascript",
    "react",
    "next.js",
    "nextjs",
    "node.js",
    "nodejs",
    "fastapi",
    "django",
    "flask",
    "mysql",
    "postgresql",
    "sql",
    "prisma",
    "docker",
    "kubernetes",
    "aws",
    "git",
    "github actions",
    "ci/cd",
    "scikit-learn",
    "pandas",
    "numpy",
    "tensorflow",
    "pytorch",
    "tailwind",
    "html",
    "css",
    "rest api",
    "graphql",
    "pytest",
    "playwright",
    "linux",
]


def clean_text(text: str | None) -> str:
    if not text:
        return ""
    stripped = HTML_TAG_RE.sub(" ", str(text))
    return WHITESPACE_RE.sub(" ", stripped).strip()


def combine_job_fields(
    title: str = "",
    description: str = "",
    requirements: str = "",
    company_profile: str = "",
) -> str:
    parts = [
        clean_text(title),
        clean_text(description),
        clean_text(requirements),
        clean_text(company_profile),
    ]
    return " ".join(p for p in parts if p).strip()


def extract_risk_indicators(text: str) -> list[str]:
    lower = clean_text(text).lower()
    return [phrase for phrase in SUSPICIOUS_PHRASES if phrase in lower]


def extract_known_skills(text: str, extra_vocab: Iterable[str] | None = None) -> list[str]:
    lower = clean_text(text).lower()
    vocab = list(COMMON_TECH_SKILLS)
    if extra_vocab:
        for item in extra_vocab:
            item_clean = item.strip().lower()
            if item_clean and item_clean not in vocab:
                vocab.append(item_clean)

    found: list[str] = []
    for skill in vocab:
        pattern = re.compile(rf"(?<![a-z0-9]){re.escape(skill)}(?![a-z0-9])", re.IGNORECASE)
        if pattern.search(lower):
            found.append(skill)
    return sorted(set(found))
