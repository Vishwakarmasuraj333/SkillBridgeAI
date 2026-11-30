# Changelog — SkillBridge AI

## v2.1.0 (2026-11-30)
- Added Recharts career analytics dashboard (`/dashboard` + `GET /api/dashboard/stats?days=7|30|90`) with pure aggregation helpers (`src/lib/analytics/summary.ts`), UTC windowing, explicit empty/error states, and source attribution.
- Added GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- Added cross-user isolation + invalid-upload live integration script (`tests/live-isolation.mjs`) and analytics unit tests.
- Fixed Gemini `v1beta` `apiVersion` compatibility for `systemInstruction` & JSON mode on `AQ.*` keys.
- Updated `README.md` and completed `BASELINE_TEST_REPORT.md`, `ML_EVALUATION.md`, and `CHANGELOG.md`.

## v2.0.0 (2026-11-30)
- Built Gemini Career Copilot (`/dashboard/assistant`), Job Application CRM (`/dashboard/job-matcher`), Analysis PDF Export (`/api/analysis/resume/[id]/pdf`), Configurable Mock Interviews, User JSON Export (`/api/user/export`), Server-Enforced Admin Console (`/dashboard/admin`), GitHub Project Analyzer, Python FastAPI ML Service (`ml-service/`), and resolved all 210 repo ESLint findings.
