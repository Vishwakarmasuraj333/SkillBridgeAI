# SkillBridge AI 2.0 — Python ML Service

FastAPI microservice providing reproducible scikit-learn models and TF-IDF similarity scoring for SkillBridge AI.

## Setup

```bash
cd ml-service
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
```

## Training & Evaluation

Train using the included 30-row curated software-testing fixture:
```bash
python scripts/train_job_risk.py
```

Train using a full public dataset (such as EMSCAD after verifying its license and schema):
```bash
python scripts/train_job_risk.py --dataset path/to/fake_job_postings.csv
```

## Run Server

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

## Run Tests

```bash
pytest -v
```
