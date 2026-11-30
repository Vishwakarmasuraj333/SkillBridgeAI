# SkillBridge AI 2.0 — Phased Implementation Plan

This plan sequences delivery into safe, verifiable stages that preserve existing functionality while upgrading the platform to SkillBridge AI 2.0.

## Phase 1: Audit & Baseline (Completed)
- Inspect dependencies, Next.js/Prisma/Tailwind versions, routes, and database schema.
- Document findings in `docs/PROJECT_AUDIT.md`, `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, and `docs/SECURITY_REVIEW.md`.
- Exclude duplicate nested `SkillBridge-ai-main/` directory from TypeScript and ESLint scans.
- Run Prisma client generation (`npx prisma generate`) and verify baseline `tsc` / `lint`.

## Phase 2: Foundation, Brand & Public Website
- Upgrade `src/app/globals.css` with SkillBridge AI emerald design tokens (`#F7F8F5`, `#202820`, `#087F5B`, `#10B981`, `#101713`), dark/light theme persistence (`localStorage` + DB sync), and `prefers-reduced-motion` utilities.
- Create original SkillBridge AI SVG brand mark, wordmark, favicon/app icon, reusable motion primitives, loading skeletons, empty-state components, `not-found.tsx`, and `error.tsx`.
- Build complete public website: `/` (revamped with interactive preview, resume/GitHub/ML/interview sections, FAQ, footer), `/features`, `/solutions`, `/pricing`, `/blog`, `/blog/[slug]`, `/about`, `/contact` (persisted via `/api/contact`), `/privacy`, `/terms`, `/cookies`, `/security`, `/policy`, `/help`, `/faq`, `/status` (real health checks).

## Phase 3: Authentication, Security & Database
- Harden `src/lib/auth.ts` (remove hardcoded fallback secret in production, safe cookie parsing, Zod validation, rate limiting).
- Secure/gate `/api/debug/*` routes (disable in production / require admin or dev-only flag; remove personal PII from `/api/debug/pdf`).
- Implement Google OAuth 2.0 (`/api/auth/google`, `/api/auth/google/callback`) with state + PKCE + ID token verification and safe unconfigured UI state.
- Implement forgot-password / reset-password (`/api/auth/forgot-password`, `/api/auth/reset-password`) and password change + account deletion (`/api/user/password`, `/api/user/account`).
- Extend `prisma/schema.prisma` cleanly with `Account`, `PasswordResetToken`, `RepositoryScan`, `RepositoryFinding`, `CareerRoadmap`, `CareerMilestone`, `Notification`, `UsageRecord`, `ContactSubmission`, `MLExperiment`, and user theme/notification preferences; generate safe SQL migration files and seed script.

## Phase 4: Resume Intelligence, Builder, Job Matcher, Cover Letter & Interview Coach
- Add explicit ATS rubric scoring breakdown alongside semantic AI review (and remove silent mock fallbacks in production).
- Upgrade Resume Builder with section reordering, add/remove sections, autosave with debounce, save-status indicator, version snapshots, 10 distinct ATS-friendly/creative templates, and verified PDF export.
- Upgrade Job Matcher (evidence from resume & JD, methodology breakdown), Cover Letter Generator (tone & length options, factual grounding), and Interview Coach (answer submission, rubric-based feedback, follow-up questions, performance trends, optional Web Speech API input with fallback).
- Upgrade History & Reports with pagination, search, type/date filters, and JSON/print-friendly report exports.

## Phase 5: GitHub Repository Analyzer
- Implement safe GitHub URL parser & REST API client (`src/lib/github/`) with bounded fetches, timeouts, and SSRF protection.
- Implement codebase inventory, dependency/CI/lint/Docker/test discovery, README quality assessment, secret-pattern scanning with immediate redaction, deterministic scoring rubric, and prompt-injection-safe Gemini review.
- Persist scans & findings in Prisma (`RepositoryScan`, `RepositoryFinding`) with `/api/github/validate`, `/api/github/scans`, `/api/github/scans/[id]`, `/api/github/scans/[id]/rescan`, `DELETE /api/github/scans/[id]`.
- Build `/dashboard/github-analyzer` and `/dashboard/github-analyzer/[id]` with tabs, severity/category filters, search, charts, and JSON/printable PDF report export.

## Phase 6: Python ML Service & MSc IT Research Module
- Build `ml-service/` (FastAPI, scikit-learn, pandas, numpy, joblib, pytest).
- Implement reproducible training & evaluation scripts for:
  1. Resume–Job TF-IDF + Cosine Similarity matcher.
  2. Job Posting Risk Classifier (Logistic Regression baseline vs. Linear SVM & Random Forest, strict train/val/test split with zero leakage, honest evaluation metrics).
- Document datasets, methodology, model cards, experiment results, and limitations in `docs/RESEARCH_METHODOLOGY.md`, `docs/DATASET_CARD.md`, `docs/MODEL_CARD.md`, `docs/EXPERIMENT_RESULTS.md`, `docs/ACADEMIC_LIMITATIONS.md`.
- Wire Next.js proxy endpoints (`/api/ml/health`, `/api/ml/models`, `/api/ml/job-risk/predict`, `/api/ml/skills/match`, `/api/ml/experiments`) and `/dashboard/ml-insights`.

## Phase 7: Career Roadmap, Skill Assessment, Settings, Notifications & SEO
- Implement `/dashboard/skill-assessment`, `/dashboard/career-roadmap`, `/dashboard/reports`, `/dashboard/notifications`, `/dashboard/billing`, and `/dashboard/settings/*` sub-routes.
- Add `sitemap.ts`, `robots.ts`, per-page metadata, and JSON-LD structured data.

## Phase 8: Hardening, Testing & Verification
- Create automated tests for Next.js (auth, validation, secret redaction, GitHub URL validation, ATS rubric, HTML escaping) and Python (`pytest` for ML preprocessing, leakage checks, training, inference).
- Document test strategy and actual recorded results in `docs/TESTING_STRATEGY.md`, `docs/TEST_REPORT.md`, and `docs/ENVIRONMENT_SETUP.md`.
- Run `npx tsc --noEmit`, `npm run lint`, `npm run build`, `pytest`, and Node test runner; verify local server startup.
