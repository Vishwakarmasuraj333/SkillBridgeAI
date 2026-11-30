# Model Card — SkillBridge AI ML Models

## Model 1: Job Posting Risk Classifier (`job_posting_risk_classifier` v1.0.0)
- **Task:** Binary text classification (`0 = legitimate`, `1 = high_risk / suspicious`).
- **Algorithms Compared:**
  1. `LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42)` (Baseline & Selected Probabilistic Artifact)
  2. `LinearSVC(class_weight="balanced", random_state=42)`
  3. `RandomForestClassifier(n_estimators=150, class_weight="balanced", random_state=42)`
- **Features:** Bigram TF-IDF (`ngram_range=(1, 2)`, `sublinear_tf=True`, English stop words) paired with deterministic suspicious-phrase indicator extraction (`extract_risk_indicators`).
- **Artifact Format:** `joblib` serialized scikit-learn `Pipeline` (`ml-service/artifacts/job_risk_model_v1.joblib`) + JSON manifest (`ml-service/artifacts/job_risk_metadata_v1.json`).
- **Intended Use:** Advisory risk screening for job seekers; outputs probability, risk tier (`LOW` / `MEDIUM` / `HIGH`), matched phrases, and an explicit verification disclaimer.
- **Out-of-Scope Use:** Automated legal/fraud adjudication or blocking legitimate employers without human review.

## Model 2: TF-IDF Skill & Cosine Similarity Matcher (`tfidf_skill_matcher` v1.0.0)
- **Task:** Unsupervised lexical alignment between resume text and job description text.
- **Features:** Bigram TF-IDF cosine similarity + deterministic technical skill vocabulary overlap (`extract_known_skills`).
- **Important Distinction:** Cosine similarity measures shared vocabulary density, **not** probability of interview selection or hiring.
