# Research Methodology — SkillBridge AI 2.0

## 1. Problem Statement
Job seekers—particularly students and early-career software developers—face three recurring challenges:
1. Opaque resume screening feedback where commercial tools provide single-number scores without separating deterministic formatting rules from semantic evaluation.
2. Unverified developer portfolios where GitHub repositories lack documentation, tests, CI checks, or accidentally expose configuration secrets.
3. Exposure to fraudulent online job/internship postings and uncalibrated role alignment.

## 2. Research Objectives
1. Design a hybrid resume evaluation pipeline combining deterministic ATS structure heuristics with schema-validated LLM review.
2. Develop a static, non-executing GitHub repository intelligence engine grounded strictly in REST API file evidence and automatic secret redaction.
3. Build a reproducible, leakage-free Python machine learning service (`ml-service/`) for:
   - Lexical Resume–Job alignment using bigram TF-IDF cosine similarity and technical skill overlap.
   - Binary classification of suspicious/fraudulent job postings comparing a Logistic Regression baseline against Linear SVM and Random Forest classifiers.

## 3. System Pipeline & Anti-Leakage Design
```text
Raw CSV Dataset
  │
  ▼  1. Schema & column validation (title, description, requirements, company_profile, fraudulent)
  ▼  2. Deterministic text cleaning (HTML tag stripping, whitespace normalization)
  ▼  3. Stratified 75% Train / 25% Test split (fixed random_state=42)
  │
  ├──► Train Split (fit TF-IDF + fit Classifier strictly on X_train, y_train)
  │
  └──► Held-Out Test Split (transform X_test -> evaluate Precision, Recall, F1, ROC-AUC, PR-AUC, Confusion Matrix)
```

## 4. Reproducibility Commands
```bash
cd ml-service
.\.venv\Scripts\python.exe scripts\train_job_risk.py
.\.venv\Scripts\pytest.exe -v
```
