# ML Evaluation Report — SkillBridge AI 2.0

Source artifact: [ml-service/artifacts/job_risk_metadata_v1.json](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/ml-service/artifacts/job_risk_metadata_v1.json)

## Dataset & Split Discipline
- **Dataset:** Curated Synthetic Software-Testing Fixture (`job_risk_sample_fixture.csv`)
- **Total Records:** `30` (`16` legitimate `0`, `14` suspicious `1`)
- **Split:** Stratified 75/25 (`22` train, `8` held-out test, seed `42`), TF-IDF fitted strictly on training split.
- **Fixture Flag:** `"is_synthetic_fixture": true`

## Held-Out Test Split Results (8 Synthetic Samples)

| Estimator | Precision | Recall | F1 | ROC-AUC | PR-AUC | Confusion Matrix (`[legit, suspicious]`) |
| --- | :---: | :---: | :---: | :---: | :---: | --- |
| `logistic_regression_baseline` *(selected)* | `1.0` | `1.0` | `1.0` | `1.0` | `1.0` | `[[4, 0], [0, 4]]` |
| `linear_svm` | `1.0` | `1.0` | `1.0` | `1.0` | `1.0` | `[[4, 0], [0, 4]]` |
| `random_forest` | `1.0` | `1.0` | `1.0` | `1.0` | `1.0` | `[[4, 0], [0, 4]]` |

## Honest Interpretation
The 8-row test evaluation demonstrates reproducibility, pipeline serialization (`job_risk_model_v1.joblib`), and train/test isolation without leakage. It does **not** prove generalization on real-world job boards; supply the full EMSCAD CSV via `python ml-service/scripts/train_job_risk.py --dataset <path>` for research benchmarking.
