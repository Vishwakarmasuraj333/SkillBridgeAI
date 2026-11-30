# AI & ML Methodology — SkillBridge AI 2.0

## 1. Clear Boundary Between Deterministic/ML vs Generative AI
SkillBridge AI explicitly separates:
1. **Deterministic Heuristics** ([src/lib/ats/rubric.ts](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/src/lib/ats/rubric.ts), [src/lib/github/secret-scanner.ts](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/src/lib/github/secret-scanner.ts)) — Repeatable structural formatting checks, contact/section detection, quantified impact bullet ratios, and regex secret scanning.
2. **Classical Machine Learning (`ml-service/`)** ([ml-service/app/models/job_risk_pipeline.py](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/ml-service/app/models/job_risk_pipeline.py), [skill_matcher.py](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/ml-service/app/models/skill_matcher.py)) — Scikit-learn supervised classification (Job Posting Risk Classifier) and unsupervised TF-IDF cosine similarity (Skill Matcher).
3. **Generative AI (`@google/genai`)** ([src/lib/gemini.ts](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/src/lib/gemini.ts), [src/lib/assistant/gemini-chat.ts](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/src/lib/assistant/gemini-chat.ts)) — Streaming Career Copilot, qualitative resume/JD explanations, interview coaching, cover letter drafting, and code review synthesis. LLM scores are never misrepresented as trained ML metrics.

## 2. Reproducible ML Pipeline & Observed Metadata
Recorded in [ml-service/artifacts/job_risk_metadata_v1.json](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/ml-service/artifacts/job_risk_metadata_v1.json):
- **Dataset Currently Bundled**: `Curated Synthetic Software-Testing Fixture` (`job_risk_sample_fixture.csv`), **30 rows** (`16` legitimate `0`, `14` suspicious `1`), stratified 75/25 split (`22` train, `8` held-out test, seed `42`) with TF-IDF fitted exclusively on the training split to prevent data leakage.
- **Models Compared**:
  - `logistic_regression_baseline` (selected)
  - `linear_svm`
  - `random_forest`
- **Observed Test Metrics on Synthetic 8-Row Test Split**:
  - Precision `1.0`, Recall `1.0`, F1 `1.0`, ROC-AUC `1.0`, PR-AUC `1.0`, Confusion Matrix `[[4, 0], [0, 4]]` across all 3 models.
- **Academic & Scientific Honesty Notice**: Because the repository currently ships with a 30-row synthetic verification fixture (`"is_synthetic_fixture": true`), the `1.0` fixture score validates code correctness and split discipline only — it does **not** claim real-world generalization. To run real benchmark experiments, supply the full public EMSCAD dataset CSV to `ml-service/scripts/train_job_risk.py --dataset <path>`.

## 3. Fairness & Responsible AI Guardrails
- Candidate ranking and resume/interview rubrics evaluate technical skills, structure, and evidence present in supplied text; protected attributes are never used as scoring features.
- ATS scores, job match percentages, fraud risk predictions, and interview grades are explicitly labeled as advisory estimates.
