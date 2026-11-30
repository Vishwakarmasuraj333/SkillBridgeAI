"""Reproducible Job Posting Risk Classification training & inference pipeline."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

from app.preprocessing.text import combine_job_fields, extract_risk_indicators

DEFAULT_SEED = 42
BASE_DIR = Path(__file__).resolve().parents[2]
ARTIFACTS_DIR = BASE_DIR / "artifacts"
DEFAULT_FIXTURE_PATH = BASE_DIR / "datasets" / "job_risk_sample_fixture.csv"
DEFAULT_ARTIFACT_PATH = ARTIFACTS_DIR / "job_risk_model_v1.joblib"
DEFAULT_METADATA_PATH = ARTIFACTS_DIR / "job_risk_metadata_v1.json"


def load_and_validate_dataset(dataset_path: Path) -> tuple[pd.DataFrame, bool]:
    if not dataset_path.exists():
        raise FileNotFoundError(f"Dataset file not found: {dataset_path}")

    df = pd.read_csv(dataset_path)
    required_cols = {"title", "description", "fraudulent"}
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(f"Dataset missing required columns: {sorted(missing)}")

    for col in ["title", "description", "requirements", "company_profile"]:
        if col not in df.columns:
            df[col] = ""
        df[col] = df[col].fillna("").astype(str)

    df["fraudulent"] = df["fraudulent"].astype(int)
    df["combined_text"] = df.apply(
        lambda row: combine_job_fields(
            row["title"],
            row["description"],
            row["requirements"],
            row["company_profile"],
        ),
        axis=1,
    )
    df = df[df["combined_text"].str.len() > 0].reset_index(drop=True)
    is_fixture = dataset_path.resolve() == DEFAULT_FIXTURE_PATH.resolve()
    return df, is_fixture


def build_candidate_pipelines(seed: int = DEFAULT_SEED) -> dict[str, Pipeline]:
    return {
        "logistic_regression_baseline": Pipeline(
            [
                (
                    "tfidf",
                    TfidfVectorizer(
                        ngram_range=(1, 2),
                        max_features=10000,
                        stop_words="english",
                        sublinear_tf=True,
                    ),
                ),
                (
                    "clf",
                    LogisticRegression(
                        class_weight="balanced",
                        max_iter=1000,
                        random_state=seed,
                    ),
                ),
            ]
        ),
        "linear_svm": Pipeline(
            [
                (
                    "tfidf",
                    TfidfVectorizer(
                        ngram_range=(1, 2),
                        max_features=10000,
                        stop_words="english",
                        sublinear_tf=True,
                    ),
                ),
                (
                    "clf",
                    LinearSVC(
                        class_weight="balanced",
                        random_state=seed,
                    ),
                ),
            ]
        ),
        "random_forest": Pipeline(
            [
                (
                    "tfidf",
                    TfidfVectorizer(
                        ngram_range=(1, 2),
                        max_features=5000,
                        stop_words="english",
                        sublinear_tf=True,
                    ),
                ),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=150,
                        class_weight="balanced",
                        random_state=seed,
                    ),
                ),
            ]
        ),
    }


def evaluate_model(
    model: Pipeline,
    x_test: pd.Series,
    y_test: pd.Series,
) -> dict[str, Any]:
    y_pred = model.predict(x_test)
    if hasattr(model, "predict_proba"):
        y_scores = model.predict_proba(x_test)[:, 1]
    elif hasattr(model, "decision_function"):
        raw = model.decision_function(x_test)
        y_scores = 1.0 / (1.0 + np.exp(-raw))
    else:
        y_scores = y_pred.astype(float)

    cm = confusion_matrix(y_test, y_pred, labels=[0, 1]).tolist()
    roc_auc = float(roc_auc_score(y_test, y_scores)) if len(set(y_test)) > 1 else None
    pr_auc = float(average_precision_score(y_test, y_scores)) if len(set(y_test)) > 1 else None

    return {
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(roc_auc, 4) if roc_auc is not None else None,
        "pr_auc": round(pr_auc, 4) if pr_auc is not None else None,
        "confusion_matrix": cm,
        "confusion_matrix_labels": ["legitimate (0)", "high_risk (1)"],
    }


def train_and_evaluate(
    dataset_path: Path = DEFAULT_FIXTURE_PATH,
    artifact_path: Path = DEFAULT_ARTIFACT_PATH,
    metadata_path: Path = DEFAULT_METADATA_PATH,
    seed: int = DEFAULT_SEED,
) -> dict[str, Any]:
    df, is_fixture = load_and_validate_dataset(dataset_path)

    x_train, x_test, y_train, y_test = train_test_split(
        df["combined_text"],
        df["fraudulent"],
        test_size=0.25,
        stratify=df["fraudulent"],
        random_state=seed,
    )

    pipelines = build_candidate_pipelines(seed=seed)
    comparisons: dict[str, dict[str, Any]] = {}
    best_name = "logistic_regression_baseline"
    best_f1 = -1.0
    best_model: Pipeline | None = None

    for name, pipeline in pipelines.items():
        # Fit strictly on training partition only to prevent data leakage
        pipeline.fit(x_train, y_train)
        metrics = evaluate_model(pipeline, x_test, y_test)
        comparisons[name] = metrics
        if metrics["f1"] > best_f1:
            best_f1 = metrics["f1"]
            best_name = name
            best_model = pipeline

    assert best_model is not None

    # Save versioned joblib artifact (must support predict_proba or fallback to logistic baseline)
    selected_model = (
        best_model
        if hasattr(best_model, "predict_proba")
        else pipelines["logistic_regression_baseline"]
    )
    selected_name = (
        best_name
        if hasattr(best_model, "predict_proba")
        else "logistic_regression_baseline"
    )

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(selected_model, artifact_path)

    label_counts = df["fraudulent"].value_counts().to_dict()
    metadata = {
        "model_name": "job_posting_risk_classifier",
        "version": "1.0.0",
        "selected_estimator": selected_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "random_seed": seed,
        "dataset": {
            "name": "Curated Synthetic Software-Testing Fixture"
            if is_fixture
            else dataset_path.name,
            "path": str(dataset_path.name),
            "is_synthetic_fixture": is_fixture,
            "total_records": int(len(df)),
            "train_records": int(len(x_train)),
            "test_records": int(len(x_test)),
            "label_distribution": {
                "legitimate_0": int(label_counts.get(0, 0)),
                "suspicious_1": int(label_counts.get(1, 0)),
            },
            "limitations": (
                "Trained on a 30-row curated synthetic fixture for software verification and baseline demonstration. "
                "Do NOT treat synthetic fixture scores as real-world generalization; supply full EMSCAD CSV via --dataset for production research benchmarks."
                if is_fixture
                else "Performance reflects the supplied dataset distribution and requires periodic calibration against new scam patterns."
            ),
        },
        "preprocessing": [
            "Strip HTML tags and collapse whitespace",
            "Concatenate title, description, requirements, and company_profile",
            "Stratified 75/25 train/test split before TF-IDF fitting (zero leakage)",
            "TF-IDF unigram+bigram vectorizer with sublinear term frequency",
        ],
        "selected_metrics": comparisons[selected_name],
        "baseline_comparisons": comparisons,
    }

    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return metadata


class JobRiskPredictor:
    def __init__(
        self,
        artifact_path: Path = DEFAULT_ARTIFACT_PATH,
        metadata_path: Path = DEFAULT_METADATA_PATH,
    ) -> None:
        self.artifact_path = artifact_path
        self.metadata_path = metadata_path
        self.model: Pipeline | None = None
        self.metadata: dict[str, Any] = {}
        self.load_or_train()

    def load_or_train(self) -> None:
        if self.artifact_path.exists() and self.metadata_path.exists():
            self.model = joblib.load(self.artifact_path)
            self.metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
        else:
            self.metadata = train_and_evaluate(
                dataset_path=DEFAULT_FIXTURE_PATH,
                artifact_path=self.artifact_path,
                metadata_path=self.metadata_path,
            )
            self.model = joblib.load(self.artifact_path)

    def predict(
        self,
        title: str,
        description: str,
        requirements: str = "",
        company_profile: str = "",
    ) -> dict[str, Any]:
        if self.model is None:
            raise RuntimeError("Job risk model is not loaded.")

        combined = combine_job_fields(title, description, requirements, company_profile)
        if not combined:
            raise ValueError("Job posting text cannot be empty.")

        proba = float(self.model.predict_proba([combined])[0][1])
        indicators = extract_risk_indicators(combined)

        if proba >= 0.7 or len(indicators) >= 2:
            risk_level = "HIGH"
        elif proba >= 0.4 or len(indicators) == 1:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        return {
            "riskProbability": round(proba, 4),
            "riskPercentage": round(proba * 100, 1),
            "riskLevel": risk_level,
            "matchedIndicators": indicators,
            "modelVersion": self.metadata.get("version", "1.0.0"),
            "selectedEstimator": self.metadata.get("selected_estimator", "unknown"),
            "isSyntheticFixtureModel": bool(
                self.metadata.get("dataset", {}).get("is_synthetic_fixture", True)
            ),
            "disclaimer": (
                "Automated risk classification is an advisory signal based on text patterns and training data; "
                "always verify employer domains and never send upfront fees or banking credentials."
            ),
        }
