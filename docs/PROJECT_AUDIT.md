# SkillBridge AI — Project Audit (Phase Zero / Baseline)

**Audit Date:** 2026-11-30  
**Target Workspace:** `c:\Users\DK\Downloads\SkillBridge-ai-main`  
**Audit Scope:** Full inspection of existing codebase, dependencies, configuration, database schema, security posture, and baseline build/type/lint checks prior to SkillBridge AI 2.0 implementation.

---

## 1. Executive Summary

SkillBridge AI is an existing Next.js App Router full-stack SaaS application built for AI-assisted resume parsing, ATS-style resume analysis, job description matching, cover letter generation, interview question generation, and a structured resume builder with PDF export.

The codebase has a solid core set of routes and UI pages, **but has several critical structural, security, and operational issues** that must be addressed before expanding into SkillBridge AI 2.0:

1. **Duplicate Nested Repository (`SkillBridge-ai-main/`):** A full duplicate copy of the source tree (71 files in `src/`, identical `package.json` and `prisma/schema.prisma`) is nested inside the root folder. Both `tsconfig.json` and `eslint.config.mjs` scan it, doubling type/lint errors.
2. **Missing Environment & Local Dependencies at Audit Start:** `node_modules` and `.env` were absent on disk. `npm install` had to be executed, and Prisma client generation is required before TypeScript checks pass.
3. **Documentation vs. Reality Mismatch:** `README.md` references Prisma v7 (`@prisma/adapter-mariadb`) and Gemini 1.5 Flash, while `package.json` actually uses **Prisma `6.2.1`** (`new PrismaClient()` in `src/lib/db.ts`) with `mysql2`, Next.js **`16.2.9`**, React **`19.2.4`**, and `.env.example` specifies `GEMINI_MODEL="gemini-2.5-flash"`.
4. **Prisma Migration Drift:** `prisma/schema.prisma` defines 9 models (`User`, `Resume`, `JobDescription`, `ResumeAnalysis`, `InterviewQuestion`, `CoverLetter`, `ActivityLog`, `ResumeBuilderDocument`, `Payment`), whereas `prisma/migrations/20260702093047_init/migration.sql` only creates the first 7 models and omits `ResumeBuilderDocument`, `Payment`, `User.isPremium`, `User.premiumUntil`, `Resume.mimeType`, and `Resume.extractionMethod`.
5. **Silent Mock AI Fallbacks:** `src/lib/ai.ts` and `src/app/api/resume-builder/generate/route.ts` silently return hardcoded mock responses (`isMock: true`) whenever `GEMINI_API_KEY` and `OPENAI_API_KEY` are unset, violating transparency requirements in production.
6. **Unauthenticated Debug Endpoints:** `/api/debug/db`, `/api/debug/tidb`, `/api/debug/pdf`, and `/api/debug/extract-test` are publicly accessible without authentication.
7. **Lint & Type Hygiene:** Baseline `npm run lint` failed with 490 problems (396 errors, 94 warnings across root and duplicate subfolder), predominantly `@typescript-eslint/no-explicit-any` and `@typescript-eslint/no-require-imports`.

---

## 2. Stack & Configuration Inventory

| Component | Observed Value | File Reference |
| :--- | :--- | :--- |
| Framework | Next.js `16.2.9` (App Router) | `package.json` |
| UI Runtime | React `19.2.4`, React DOM `19.2.4` | `package.json` |
| Language | TypeScript `^5` (`strict: true`) | `tsconfig.json` |
| Styling | Tailwind CSS `^4`, `@tailwindcss/postcss` | `package.json`, `src/app/globals.css` |
| ORM & DB | Prisma `6.2.1`, `@prisma/client` `6.2.1`, `mysql2` `^3.22.6` | `package.json`, `prisma/schema.prisma` |
| AI SDKs | `@google/generative-ai` `^0.24.1`, `openai` `^6.45.0` | `package.json`, `src/lib/gemini.ts`, `src/lib/openai.ts` |
| File & PDF | `pdf-parse` `^2.4.5`, `mammoth` `^1.12.0`, `pdf-lib` `^1.17.1` | `package.json`, `src/lib/pdf.ts`, `src/lib/pdf/generate-resume-pdf.ts` |
| Payments | `razorpay` `^2.9.6` | `package.json`, `src/app/api/payments/razorpay/*` |
| Auth | `bcryptjs` `^3.0.3`, `jsonwebtoken` `^9.0.3` | `src/lib/auth.ts` |
| Git Repo | `.git` directory not present in workspace | `git status` (`fatal: not a git repository`) |

---

## 3. Existing Routes & Features Inventory

### Public & Auth Pages
- `/` (`src/app/page.tsx`) — Single-page landing page with dark zinc/blue theme, static feature cards, how-it-works, and pricing preview.
- `/login` (`src/app/login/page.tsx`) — Email/password sign-in form.
- `/register` (`src/app/register/page.tsx`) — Name/email/password registration form.

### Dashboard Pages (`src/app/dashboard/*`)
- `/dashboard` — Server-rendered overview fetching real counts from Prisma (`Resume`, `ResumeBuilderDocument`, `ResumeAnalysis`, `InterviewQuestion`, `CoverLetter`, `ActivityLog`).
- `/dashboard/resume-upload` — File upload (PDF, PNG, JPG, JPEG, WEBP, DOCX) and manual text paste, preview modal, delete confirmation.
- `/dashboard/resume-analyzer` — Select uploaded resume, run AI ATS review, view score/strengths/weaknesses/keywords/checklist.
- `/dashboard/resume-builder` & `/dashboard/resume-builder/[id]` — Create structured resume from uploaded resume via AI, edit sections, switch templates (`templatesListRegistry` with 40+ template configs across layout types/palettes), export PDF via `pdf-lib`.
- `/dashboard/job-matcher` — Paste JD, select resume, run AI match comparison.
- `/dashboard/cover-letter` — Generate and edit tailored cover letters.
- `/dashboard/interview-coach` — Generate HR/Technical/Project/Mixed Q&A sets with difficulty level.
- `/dashboard/history` — View and delete past analyses, interviews, cover letters, and view activity logs.
- `/dashboard/settings` — Edit display name, toggle light/dark theme (client-only, not persisted to DB), view env config status, run `/api/ai/health` check, logout.

### API Routes (`src/app/api/*`)
- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`
- User: `/api/user/profile`
- Resumes: `/api/resumes`, `/api/resumes/upload`, `/api/resumes/manual`, `/api/resumes/[id]`
- Analysis: `/api/analysis/resume`, `/api/analysis/job-match`
- Resume Builder: `/api/resume-builder`, `/api/resume-builder/generate`, `/api/resume-builder/[id]`, `/api/resume-builder/[id]/improve`, `/api/resume-builder/[id]/download`
- Cover Letter: `/api/cover-letter`, `/api/cover-letter/generate`, `/api/cover-letter/[id]`
- Interview: `/api/interview`, `/api/interview/generate`
- Dashboard & History: `/api/dashboard/stats`, `/api/activity`, `/api/history`, `/api/history/[id]`
- Payments: `/api/payments/razorpay/create-order`, `/api/payments/razorpay/verify`, `/api/payments/razorpay/webhook`
- Health & Debug: `/api/ai/health`, `/api/debug/db`, `/api/debug/tidb`, `/api/debug/pdf`, `/api/debug/extract-test`

---

## 4. Baseline Checks Observed

| Check | Command | Outcome | Key Findings |
| :--- | :--- | :--- | :--- |
| TypeScript | `npx tsc --noEmit` | Failed (exit code 2) | 14 `TS7006` implicit `any` errors (`history/route.ts`, `resumes/route.ts`, `dashboard/page.tsx`) due to un-generated Prisma Client types + duplicate `SkillBridge-ai-main/` folder scanned. |
| ESLint | `npm run lint` | Failed (exit code 1) | 490 problems (396 errors, 94 warnings) across both root and duplicate `SkillBridge-ai-main/` folder. |
| Database | `Get-Service *mysql*` / port 3306 | Not running locally | No `.env` file present; no local MySQL daemon running on port 3306. |
| Tests | N/A | None present | Zero automated frontend, API, or ML test suites in repository. |

---

## 5. Identified Defects, Technical Debt & Missing Modules

### Technical Debt & Bugs
- **Hardcoded JWT Fallback Secret:** `src/lib/auth.ts` falls back to `"skillbridge_super_secret_jwt_key_2026"` if `JWT_SECRET` is missing.
- **Unsafe Cookie Parser:** `cookieHeader.split(";").map((c) => c.trim().split("="))` truncates cookie values containing `=`.
- **Silent Mock Mode in AI:** `generateJSONWithAI()` returns `{ isMock: true }` with fabricated resume scores/questions when AI keys are missing instead of distinguishing unconfigured state or explicit dev-only demo mode.
- **Unauthenticated Debug Endpoints:** 4 `/api/debug/*` routes lack auth checks; `/api/debug/pdf` embeds personal name/email/phone; `/api/debug/extract-test` parses arbitrary uploaded files without auth.
- **HTML Injection in `src/lib/resume-html.ts`:** Unescaped string interpolation of resume fields into HTML strings.
- **Theme Persistence Missing:** Theme toggle only toggles `.light-theme` on `document.body` without `localStorage` or DB persistence.
- **No Input Validation Library:** Request payloads use manual checks rather than Zod schemas.
- **No Rate Limiting or Usage Quotas:** Auth and AI routes have no rate limiting or usage tracking.

### Missing Modules for SkillBridge AI 2.0
1. **Design System & Brand Refresh:** Emerald palette (`#087F5B`, `#10B981`, `#F7F8F5`, `#101713`), custom SVG career-network mark, favicon, skeletons, 404/error pages, accessible animations (`prefers-reduced-motion`).
2. **Multi-Page Public Site:** `/features`, `/solutions`, `/pricing`, `/blog`, `/blog/[slug]`, `/about`, `/contact`, `/privacy`, `/terms`, `/cookies`, `/security`, `/policy`, `/help`, `/faq`, `/status`.
3. **Authentication Extensions:** Real Google OAuth (PKCE + state + token verification), forgot/reset password tokens, password change, session management, account deletion, login rate limiting.
4. **GitHub Repository Analyzer:** URL validation, official GitHub REST API integration, codebase/README/CI/security/secret scanning with strict redaction, prompt-injection defense, Gemini grounded review, rubric scoring, scan history & exports.
5. **Python ML Service (`ml-service/`):** FastAPI service with scikit-learn, pandas, numpy, joblib, pytest, real datasets/baselines, leakage-free pipelines, TF-IDF resume-job matcher, job posting risk classifier, and `/dashboard/ml-insights` academic research module.
6. **Career Roadmap & Skill Assessment:** Skill gap assessment, weekly milestones, persistent progress tracking (`/dashboard/career-roadmap`, `/dashboard/skill-assessment`).
7. **Reports, Notifications, Sub-settings & Tests:** Structured automated test suite (Vitest/Node tests + Pytest) and observability.
