# SkillBridge AI 2.0 — Intelligent Career & Developer Intelligence Platform

SkillBridge AI is a full-stack Next.js App Router, Prisma/MySQL, Google Gemini (`@google/genai`), and Python scikit-learn Career Intelligence platform built for academic M.Sc. IT demonstration, portfolio showcase, and reproducible AI/ML experimentation.

## Core Capabilities

1. **Gemini Career Copilot (`/dashboard/assistant`)**: Streaming server-side `@google/genai` assistant (`v1beta`), persistent Prisma conversation history, rename/pin/search/archive/delete, message edit & resubmit, regenerate, stop generation, feedback, attachment extraction (`.pdf`, `.txt`, `.md`, code), and ownership-checked SkillBridge workspace tools.
2. **Resume Intelligence & Builder (`/dashboard/resume-upload`, `/dashboard/resume-analyzer`, `/dashboard/resume-builder`)**: Secure PDF/DOCX/image extraction (`pdf-parse`, `mammoth`, Gemini OCR fallback) + manual paste fallback, deterministic ATS rubric + semantic AI scoring, downloadable PDF analysis reports (`/api/analysis/resume/[id]/pdf`), and 10 resume builder templates with `pdf-lib` export and version snapshots.
3. **Job Matcher & Application CRM (`/dashboard/job-matcher`)**: Explainable resume vs. user-supplied job description matching, missing requirement breakdown, match PDF report export, and full Application CRM pipeline (`SAVED`, `APPLIED`, `ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`) with search, status filters, deadlines, notes, and status history.
4. **GitHub Project Analyzer (`/dashboard/github-analyzer`)**: Safe public repo metadata/README/file analysis, secret pattern scanner with redaction, prompt-injection delimiters, and saved timestamped `RepositoryScan` reports.
5. **AI Mock Interview & Career Roadmap (`/dashboard/interview-coach`, `/dashboard/career-roadmap`)**: Configurable difficulty, focus (`Technical`, `Project Based` viva, `HR`, `Behavioral`, `Mixed`), question count (`3`–`10`), countdown timer, saved practice answers & rubric feedback, plus 12-week skill-gap roadmaps.
6. **Python ML Research Service (`ml-service/`)**: FastAPI microservice (`:8001`) with reproducible scikit-learn TF-IDF classification (`job_posting_risk_classifier`), baseline comparisons, and TF-IDF cosine skill overlap matching.
7. **Real-Data Workspace Analytics & Security**: User-scoped Recharts analytics on `/dashboard` (`7D`/`30D`/`90D`), HttpOnly JWT sessions, Google OAuth PKCE support, JSON personal data export (`/api/user/export`), account deletion, and server-enforced `ADMIN` console (`/dashboard/admin`).

---

## Tech Stack

- **Frontend:** Next.js `16.2.9` (App Router, Turbopack), React `19.2.4`, TypeScript strict mode, Tailwind CSS `v4`, Recharts, Lucide React
- **Backend & ORM:** Next.js Node Route Handlers, Prisma `^6.2.1` (`6.19.3`), MySQL / MariaDB / TiDB, Zod validation
- **AI & Parsing:** `@google/genai` (`gemini-3-flash-preview` / `gemini-3.1-flash-lite`), `pdf-parse`, `mammoth`, `pdf-lib`
- **ML Microservice:** Python `3.13` / FastAPI / scikit-learn / joblib / pytest + built-in TypeScript TF-IDF & Job Risk fallback engine (`src/lib/ml-builtin.ts`)

---

## Contributors & Collaboration

- **Suraj Vishwakarma** ([@Vishwakarmasuraj333](https://github.com/Vishwakarmasuraj333)) — Repository Owner & Lead Full-Stack / AI-ML Architect
- **Mamta Yadav** ([@MamtaYdvTech1](https://github.com/MamtaYdvTech1)) — Collaborator & Co-Contributor

---

## Quick Local Setup

```powershell
# 1. Configure environment (never commit .env)
copy .env.example .env

# 2. Install Node deps & push Prisma schema
npm install
npx prisma generate
npx prisma db push
node prisma/seed.mjs   # optional dev sample account: demo.student@skillbridge.local

# 3. Start Python ML microservice (:8001)
cd ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001

# 4. Run web app (:3000) and verification checks
npm run dev
npx tsc --noEmit
npm run lint
npm test
```

See `docs/TEST_REPORT.md`, `docs/DEPLOYMENT_GUIDE.md`, and `docs/KNOWN_LIMITATIONS.md` for full evidence and honest operational notes.
