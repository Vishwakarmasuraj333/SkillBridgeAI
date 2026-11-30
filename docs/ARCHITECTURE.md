# SkillBridge AI 2.0 — System Architecture

## 1. High-Level Architecture

SkillBridge AI 2.0 is organized as a two-service architecture while preserving the core Next.js full-stack monolith:

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Browser / Client (React 19)                       │
│  Public Site (/features, /blog, /pricing, ...)  |  Dashboard Workspace    │
└───────────────────────────────┬───────────────────────────┬───────────────┘
                                │ HTTPS / Cookie Session    │
┌───────────────────────────────▼───────────────────────────▼───────────────┐
│                    Next.js 16 App Router (Node.js Runtime)                │
│                                                                           │
│  • Auth & Security: JWT HttpOnly Cookie + Google OAuth 2.0 (PKCE)        │
│  • Validation & Observability: Zod Schemas, Request IDs, Rate Limiter     │
│  • Resume Intelligence: pdf-parse, mammoth, pdf-lib, Structured Normalizer│
│  • GitHub Analyzer: Safe URL parser, bounded GitHub REST API, Secret scan │
│  • AI Gateway: Gemini SDK (gemini-2.5-flash) w/ timeouts & JSON validation│
│  • Persistence: Prisma ORM (v6.2.1) -> MySQL / TiDB Cloud                 │
└───────────────────────────────┬───────────────────────────┬───────────────┘
                                │                           │
             ┌──────────────────▼──────────┐     ┌──────────▼───────────────┐
             │   MySQL / TiDB Database     │     │  Python ML Service       │
             │   (Prisma Managed Schema)   │     │  (FastAPI + scikit-learn)│
             │                             │     │  • TF-IDF Skill Matcher  │
             │  Users, Resumes, Analyses,  │     │  • Job Risk Classifier   │
             │  GitHubScans, Roadmaps,     │     │  • Experiment Metadata   │
             │  MLModels, AuditLogs, etc.  │     │  • Model Artifacts (joblib)│
             └─────────────────────────────┘     └──────────────────────────┘
```

---

## 2. Service Boundaries

### 2.1 Next.js Application (`src/`)
- **Server Components by Default:** Layouts, dashboard overview, blog pages, legal/marketing pages, and public documentation render on the server. Client Components are restricted to interactive editors, forms, charts, and theme/motion controls.
- **Service Layer (`src/lib/`):**
  - `src/lib/auth.ts`: Session JWT signing/verification (strict secret handling), cookie parsing, `getAuthenticatedUser`, password hashing.
  - `src/lib/oauth/google.ts`: Google OAuth 2.0 authorization URL builder (state + PKCE S256), token exchange, ID token verification, safe redirect enforcement.
  - `src/lib/rate-limit.ts`: Sliding-window in-memory / DB-backed rate limiting for auth, contact, AI, and GitHub scan endpoints.
  - `src/lib/ai.ts` & `src/lib/prompts/`: Separated prompt templates, strict Zod output validation, explicit `AI_DEMO_MODE` guard (never silent mock fallback in production), usage tracking.
  - `src/lib/github/`: URL validation, SSRF-safe GitHub REST API client (`api.github.com` allowlist, bounded file sizes/counts, timeouts), secret pattern scanner with immediate redaction, deterministic engineering rubric, prompt-injection-resistant AI review.
  - `src/lib/ats/`: Explicit rubric-based ATS deterministic formatter/keyword evaluator paired with semantic AI suggestions.
  - `src/lib/ml-client.ts`: Typed HTTP client communicating with `ML_SERVICE_URL` with timeout and graceful degraded-state reporting when the Python service is offline.

### 2.2 Python ML Service (`ml-service/`)
- Independent FastAPI service running on `ML_SERVICE_URL` (default `http://127.0.0.1:8001`).
- **Pipelines:**
  1. **Resume–Job Similarity Engine:** TF-IDF vectorizer + cosine similarity + skill overlap extractor (explicitly distinguishing cosine similarity from hiring probability).
  2. **Job Posting Fraud/Risk Classifier:** Reproducible scikit-learn pipeline (`TfidfVectorizer` + `LogisticRegression` baseline vs. `LinearSVC` / `RandomForestClassifier`) trained on an external or documented labeled dataset (with an explicit synthetic fixture mode clearly flagged for offline software testing).
  3. **Model Registry & Experiment Artifacts:** Versioned `joblib` bundles + JSON evaluation manifests (`precision`, `recall`, `f1`, `roc_auc`, `confusion_matrix`, dataset provenance, split counts).

---

## 3. Data Flow & Ownership Model

- Every user-owned table (`Resume`, `ResumeAnalysis`, `JobDescription`, `CoverLetter`, `InterviewQuestion`, `ResumeBuilderDocument`, `RepositoryScan`, `CareerRoadmap`, `Notification`, `UsageRecord`, `Payment`) enforces `userId` scoping in every Prisma `findFirst`/`findMany`/`update`/`delete` query.
- Sensitive tokens (Google OAuth state/verifier, password reset tokens) are stored hashed or in HttpOnly short-lived signed cookies with strict `SameSite=Lax` and `Path=/`.
- Discovered secrets in GitHub repository scans are redacted immediately in memory (`[REDACTED_SECRET]`) and **never** persisted to the database or returned in API responses.

---

## 4. Compatibility Notes

- **Next.js `16.2.9`:** Dynamic route params (`params`) are asynchronous (`Promise<{ ... }>`). Route handlers must `await params` and `await cookies()`.
- **Prisma `6.2.1`:** Uses standard `PrismaClient` with `datasource db { provider = "mysql", url = env("DATABASE_URL") }`. Do not introduce Prisma 7-only `@prisma/adapter-mariadb` config unless upgrading Prisma intentionally.
- **Tailwind CSS v4:** Theme tokens are defined via CSS custom properties in `src/app/globals.css` and exposed to utility classes via `@theme inline`.
