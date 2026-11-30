# API Reference — SkillBridge AI 2.0

All API routes run on the Next.js Node.js runtime under `/api/*`. Unless marked **Public**, routes enforce `getAuthenticatedUser(req)` returning `401 Unauthorized` when missing or invalid.

## Public & Health
- `GET /api/health` — Public live status for web app, DB connectivity (`latencyMs`), AI env readiness, Google OAuth env readiness, GitHub token config, and ML FastAPI reachability.
- `POST /api/contact` — Public contact submission persisted in `ContactSubmission`.

## Authentication & User Account
- `POST /api/auth/register` / `POST /api/auth/login` / `POST /api/auth/logout` / `GET /api/auth/me`
- `GET /api/auth/google` & `GET /api/auth/google/callback` — Server-side OAuth code exchange.
- `POST /api/auth/forgot-password` / `POST /api/auth/reset-password`
- `GET|PATCH /api/user/profile` — Profile & theme preferences.
- `POST /api/user/password` — Password update.
- `GET /api/user/export` — Downloads authenticated JSON export (`skillbridge-ai-data-export.json`).
- `DELETE /api/user/account` — Requires email confirmation; permanently cascades user-owned records.

## Conversational Copilot (`/api/assistant/*`)
- `GET|POST /api/assistant/conversations` — Cursor-paginated/searchable/archivable list & create.
- `GET|PATCH|DELETE /api/assistant/conversations/[id]` — Load message thread, rename/pin/archive, or delete.
- `POST /api/assistant/conversations/[id]/stream` — SSE stream (`event: meta|delta|done|interrupted|error`), supports edit/resubmit via `replaceFromMessageId`, server `AbortSignal`, and transaction persistence.
- `POST /api/assistant/messages/[id]/regenerate` — SSE regeneration from user turn.
- `POST /api/assistant/messages/[id]/feedback` — Upsert `UP`/`DOWN` rating in `ChatFeedback`.
- `POST /api/assistant/attachments/extract` — Validates `.pdf`/`.txt`/`.md`/code uploads (`<=5MB`) and extracts safe text.
- `POST /api/assistant/tools/execute` — Runs allowlisted ownership-checked SkillBridge workspace tools.

## Resumes, Matching & CRM
- `POST /api/resumes/upload` / `POST /api/resumes/manual` / `GET|DELETE /api/resumes` & `/api/resumes/[id]`
- `POST /api/analysis/resume` — Deterministic ATS rubric + Gemini semantic evaluation.
- `GET /api/analysis/resume/[id]/pdf` — Generates downloadable `pdf-lib` Intelligence PDF Report.
- `POST /api/analysis/job-match` — User-supplied JD vs resume explainable comparison.
- `GET|POST /api/applications` & `PATCH|DELETE /api/applications/[id]` — Job Application CRM with `statusHistory`.
- `GET|POST /api/resume-builder*` & `/api/resume-builder/[id]/download|improve` — Resume builder & PDF export.
- `GET|POST /api/cover-letter*` — Grounded cover letters.

## Interviews, GitHub, Roadmaps, ML & Admin
- `GET /api/interview` / `POST /api/interview/generate` / `POST /api/interview/feedback`
- `POST /api/github/validate` / `GET|POST /api/github/scans` & `/api/github/scans/[id]|rescan`
- `GET|POST /api/career-roadmap` / `PATCH /api/career-roadmap/[id]/milestones/[milestoneId]`
- `GET /api/skill-assessment`
- `GET /api/ml/health|models|experiments`, `POST /api/ml/job-risk/predict`, `POST /api/ml/skills/match`
- `GET /api/admin/overview` — **Server-enforced `user.role === "ADMIN"`** (`403 Forbidden` otherwise).
- `GET /api/debug/*` — Disabled (`404`) when `NODE_ENV === "production"`.
