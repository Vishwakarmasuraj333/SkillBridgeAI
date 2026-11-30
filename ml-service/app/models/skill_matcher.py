"""TF-IDF + Cosine Similarity Resume-to-Job Matcher."""

from __future__ import annotations

from typing import Any
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.preprocessing.text import clean_text, extract_known_skills


def compute_skill_match(resume_text: str, job_description: str) -> dict[str, Any]:
    cleaned_resume = clean_text(resume_text)
    cleaned_jd = clean_text(job_description)

    if not cleaned_resume or not cleaned_jd:
        raise ValueError("Both resume_text and job_description must be non-empty.")

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        stop_words="english",
        max_features=3000,
        sublinear_tf=True,
    )
    matrix = vectorizer.fit_transform([cleaned_resume, cleaned_jd])
    similarity = float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])

    resume_skills = set(extract_known_skills(cleaned_resume))
    jd_skills = set(extract_known_skills(cleaned_jd))

    matching_skills = sorted(resume_skills & jd_skills)
    missing_skills = sorted(jd_skills - resume_skills)
    skill_overlap_ratio = (
        len(matching_skills) / len(jd_skills) if len(jd_skills) > 0 else similarity
    )

    feature_names = vectorizer.get_feature_names_out()
    resume_vec = matrix[0].toarray()[0]
    jd_vec = matrix[1].toarray()[0]
    shared_weights = resume_vec * jd_vec
    top_idx = shared_weights.argsort()[::-1][:10]
    top_shared_terms = [
        str(feature_names[i]) for i in top_idx if shared_weights[i] > 0
    ]

    return {
        "cosineSimilarity": round(similarity, 4),
        "similarityPercentage": round(similarity * 100, 1),
        "skillOverlapPercentage": round(skill_overlap_ratio * 100, 1),
        "matchingSkills": matching_skills,
        "missingSkills": missing_skills,
        "topSharedTerms": top_shared_terms,
        "methodology": (
            "TF-IDF bigram cosine similarity combined with deterministic technical skill overlap. "
            "This measures lexical text alignment, not probability of hiring."
        ),
    }
