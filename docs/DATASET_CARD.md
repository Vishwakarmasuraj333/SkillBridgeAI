# Dataset Card — Job Posting Risk Classification

## 1. Current Repository Dataset Artifact
- **File:** `ml-service/datasets/job_risk_sample_fixture.csv`
- **Nature:** Curated Synthetic Software-Testing Fixture (`is_synthetic_fixture: true`)
- **Records:** 30 rows total (`legitimate (0): 16`, `suspicious (1): 14`)
- **Partitioning:** Stratified 75/25 split -> **22 training records**, **8 held-out test records** (`random_state=42`).
- **Columns Used:** `title`, `description`, `requirements`, `company_profile`, `has_company_logo`, `telecommuting`, `fraudulent`.

## 2. Intended Production / Benchmark Dataset (External)
- **Target Public Dataset:** Employment Scam Aegean Dataset (EMSCAD), ~17,880 job postings (866 fraudulent, ~4.8% positive class).
- **Why Not Bundled Directly:** External dataset licensing and redistribution terms should be reviewed by the researcher before bundling; the pipeline supports passing any EMSCAD-schema CSV directly via:
  ```bash
  python scripts/train_job_risk.py --dataset path/to/fake_job_postings.csv
  ```

## 3. Known Dataset Limitations
1. The included 30-row CSV is **strictly a software verification and pipeline-reproducibility fixture**.
2. Scores obtained on the 8-row test split (`1.0` F1/ROC-AUC) **must not be cited as real-world generalization performance**.
3. Real-world EMSCAD data exhibits heavy class imbalance (~4.8% fraudulent) and domain shift across newer messaging-app/crypto scam phrasing.
