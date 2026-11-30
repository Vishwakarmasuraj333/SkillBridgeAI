"""FastAPI Machine Learning Service for SkillBridge AI 2.0."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from app.models.job_risk_pipeline import JobRiskPredictor
from app.models.skill_matcher import compute_skill_match

predictor: JobRiskPredictor | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global predictor
    predictor = JobRiskPredictor()
    yield
    predictor = None


app = FastAPI(
    title="SkillBridge AI ML Service",
    version="2.0.0",
    description="Reproducible scikit-learn inference service for job risk detection and TF-IDF skill matching.",
    lifespan=lifespan,
)


class JobRiskRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=250)
    description: str = Field(..., min_length=15, max_length=20000)
    requirements: str = Field(default="", max_length=10000)
    company_profile: str = Field(default="", max_length=10000)


class SkillMatchRequest(BaseModel):
    resume_text: str = Field(..., min_length=20, max_length=40000)
    job_description: str = Field(..., min_length=20, max_length=25000)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "skillbridge-ml-service",
        "modelLoaded": predictor is not None and predictor.model is not None,
    }


@app.get("/models")
def list_models() -> dict[str, Any]:
    if predictor is None:
        raise HTTPException(status_code=503, detail="ML predictor not initialized.")
    return {
        "models": [
            {
                "id": "job_posting_risk_classifier",
                "metadata": predictor.metadata,
            },
            {
                "id": "tfidf_skill_matcher",
                "version": "1.0.0",
                "type": "Unsupervised TF-IDF + Cosine Similarity",
            },
        ]
    }


@app.get("/experiments/latest")
def latest_experiment() -> dict[str, Any]:
    if predictor is None:
        raise HTTPException(status_code=503, detail="ML predictor not initialized.")
    return predictor.metadata


@app.post("/predict/job-risk")
def predict_job_risk(payload: JobRiskRequest) -> dict[str, Any]:
    if predictor is None:
        raise HTTPException(status_code=503, detail="ML predictor not initialized.")
    try:
        return predictor.predict(
            title=payload.title,
            description=payload.description,
            requirements=payload.requirements,
            company_profile=payload.company_profile,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/skills/match")
def match_skills(payload: SkillMatchRequest) -> dict[str, Any]:
    try:
        return compute_skill_match(
            resume_text=payload.resume_text,
            job_description=payload.job_description,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
