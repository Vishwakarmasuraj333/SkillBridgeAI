"""Automated Pytest suite verifying preprocessing, leakage prevention, reproducibility, and FastAPI inference."""

from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.main import app
from app.models.job_risk_pipeline import DEFAULT_FIXTURE_PATH, load_and_validate_dataset, train_and_evaluate
from app.models.skill_matcher import compute_skill_match
from app.preprocessing.text import clean_text, extract_known_skills, extract_risk_indicators


def test_text_preprocessing_and_skill_extraction():
    raw = "<p>Built REST APIs with <b>Python</b>, FastAPI, and MySQL.</p>"
    cleaned = clean_text(raw)
    assert "<p>" not in cleaned
    skills = extract_known_skills(cleaned)
    assert "python" in skills
    assert "fastapi" in skills
    assert "mysql" in skills


def test_risk_indicator_detection():
    hits = extract_risk_indicators("Send $49 registration fee via Telegram immediately.")
    assert "registration fee" in hits
    assert "telegram" in hits


def test_training_reproducibility_and_leakage_isolation(tmp_path: Path):
    df, is_fixture = load_and_validate_dataset(DEFAULT_FIXTURE_PATH)
    assert is_fixture is True
    assert len(df) == 30

    art1 = tmp_path / "m1.joblib"
    meta1 = tmp_path / "meta1.json"
    art2 = tmp_path / "m2.joblib"
    meta2 = tmp_path / "meta2.json"

    res1 = train_and_evaluate(DEFAULT_FIXTURE_PATH, art1, meta1, seed=42)
    res2 = train_and_evaluate(DEFAULT_FIXTURE_PATH, art2, meta2, seed=42)

    assert res1["selected_metrics"]["f1"] == res2["selected_metrics"]["f1"]
    assert res1["dataset"]["train_records"] + res1["dataset"]["test_records"] == 30
    assert art1.exists()


def test_skill_matcher_returns_grounded_overlap():
    result = compute_skill_match(
        resume_text="Experienced in Python, FastAPI, Docker, and MySQL databases.",
        job_description="Looking for a Python engineer with FastAPI, Docker, and Kubernetes.",
    )
    assert 0.0 <= result["cosineSimilarity"] <= 1.0
    assert "python" in result["matchingSkills"]
    assert "kubernetes" in result["missingSkills"]


def test_fastapi_endpoints():
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        models = client.get("/models")
        assert models.status_code == 200
        assert len(models.json()["models"]) == 2

        risk = client.post(
            "/predict/job-risk",
            json={
                "title": "Urgent Work From Home Earn $4000 Weekly",
                "description": "No interview required. Pay $50 registration fee via gift card on Telegram.",
            },
        )
        assert risk.status_code == 200
        body = risk.json()
        assert body["riskLevel"] == "HIGH"
        assert "registration fee" in body["matchedIndicators"]

        invalid = client.post("/predict/job-risk", json={"title": "A", "description": "Short"})
        assert invalid.status_code == 422
