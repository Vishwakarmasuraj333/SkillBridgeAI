# Experiment Results — Recorded Benchmarks

All metrics below were recorded directly by executing `ml-service/scripts/train_job_risk.py` on `2026-11-30T17:10:33Z` (`random_seed=42`).

## 1. Executed Run Summary
- **Dataset:** `job_risk_sample_fixture.csv` (**Curated Synthetic Software-Testing Fixture**, `is_synthetic_fixture: true`)
- **Total Records:** 30 (`22` train, `8` test; `16` legitimate, `14` suspicious)
- **Selected Probabilistic Artifact:** `logistic_regression_baseline`

## 2. Recorded Model Comparison (8-row Stratified Test Split)

| Estimator | Precision | Recall | F1 | ROC-AUC | PR-AUC | Confusion Matrix `[[TN, FP], [FN, TP]]` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `logistic_regression_baseline` | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 | `[[4, 0], [0, 4]]` |
| `linear_svm` | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 | `[[4, 0], [0, 4]]` |
| `random_forest` | 1.0 | 1.0 | 1.0 | 1.0 | 1.0 | `[[4, 0], [0, 4]]` |

> **Academic Honesty Note:** Perfect scores (`1.0`) reflect the small, cleanly separable 30-row software-testing fixture (`n_test = 8`). When benchmarking for final thesis/viva reporting, supply the full public EMSCAD dataset via `--dataset` and re-record metrics from `ml-service/artifacts/job_risk_metadata_v1.json`.

## 3. Software Verification (`pytest -v`)
Executed `.\.venv\Scripts\pytest.exe -v`:
- `test_text_preprocessing_and_skill_extraction`: PASSED
- `test_risk_indicator_detection`: PASSED
- `test_training_reproducibility_and_leakage_isolation`: PASSED
- `test_skill_matcher_returns_grounded_overlap`: PASSED
- `test_fastapi_endpoints`: PASSED
- **Total:** 5 passed in 7.23s.
