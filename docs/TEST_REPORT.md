# Master Test & Verification Report — SkillBridge AI 2.0

**Execution Date:** 2026-12-01 (local IST)  
**Environment:** Windows (Node.js v24.14.0, Python 3.14.3, Next.js 16.2.9 Turbopack, Prisma 6.19.3, XAMPP MariaDB `10.4.32` on `127.0.0.1:3306`)

---

## 1. Automated Verification Results (Latest Run)

| Gate | Command | Exit Code | Observed Result |
| --- | --- | :---: | --- |
| TypeScript Strict Check | `npx tsc --noEmit` | `0` | **0 errors** across the workspace |
| Full-Repo ESLint | `npm run lint` | `0` | **0 errors, 0 warnings** |
| Node Unit & Security Suite | `npm test` (`tests/core.test.mjs`, `tests/assistant.test.mjs`, `tests/security-api.test.mjs`, `tests/documents.test.mjs`, `tests/career-intelligence.test.mjs`) | `0` | **36 passed, 0 failed, 0 skipped** in `665.2993ms` (includes skill normalization, gap & priority formulas, deterministic assessment grading, roadmap adaptation math, floating assistant provider/error verification, document validation/mapping, analytics, and Gemini streaming checks) |
| Python ML Pytest Suite | `.\ml-service\.venv\Scripts\pytest.exe ml-service -v` | `0` | **5 passed, 0 failed** in `3.91s` (1 FastAPI TestClient httpx deprecation warning) |
| Full Production Build | `npx next build` | `0` | Turbopack compiled `/dashboard/career-profile`, `/dashboard/skill-gap`, `/dashboard/skill-assessment`, `/dashboard/career-roadmap`, `/dashboard/career-roadmap/[id]`, `/dashboard/documents`, and `/api/assistant/chat` cleanly (Note: `prisma generate` inside `npm run build` hits a Windows DLL lock (`EPERM`) while an external `next dev` process holds `query_engine-windows.dll.node` on port `3000`; Client `v6.19.3` was freshly regenerated prior via `npx prisma generate`) |
| Dependency Security Audit | `npm audit --audit-level=high` | Non-zero | **24 vulnerabilities** (`9 moderate`, `14 high`, `1 critical`) reported in lockfile dependencies (tracked in CI & security review; major upgrades withheld to avoid unrequested breaking changes) |

---

## 2. Live End-to-End & Isolation Verification (`http://localhost:3000` + Live MariaDB + Live Gemini + ML `:8001`)

Verified against live Next.js (`http://localhost:3000`), XAMPP MariaDB (`skillbridge_db`, 31 Prisma tables including 6 Document Assistant models), `@google/genai` (`v1beta` with `gemini-2.5-flash`), public GitHub API, and FastAPI ML (`127.0.0.1:8001`):

1. **System Health (`/api/health`)**: `ok: true`, `webApp: "online"`, `database: "connected"` (`88ms`), `aiGemini.configured: true`, `googleOAuth.configured: true`, `githubApi.configured: true` (`tokenConfigured: false`), `mlService: "online"` (`7ms`).
2. **Google OAuth PKCE Initiation (`GET /api/auth/google`)**: Returns `307` redirect to `accounts.google.com` with `code_challenge_method=S256` and `redirect_uri=http://localhost:3000/api/auth/google/callback`. *(Full interactive Google account callback sign-in requires configuring the Authorised Redirect URI and Consent Screen Test Users in Google Cloud Console and completing consent in a live browser.)*
3. **Route Protection & Full Dashboard Coverage**:
   - Unauthenticated requests to `/dashboard`, `/dashboard/documents`, `/dashboard/resume-upload`, `/dashboard/assistant`, and `/dashboard/admin` return HTTP `307` redirecting to `/login` (`src/proxy.ts` + `DashboardLayout`).
   - Unauthenticated requests to private APIs (including `/api/documents`) return HTTP `401 Unauthorized`.
4. **AI Document Understanding & Smart Form Filling E2E (`node tests/live-documents-e2e.mjs`)**: Passed (`LIVE_DOCUMENT_E2E_OK`, `exit code 0`) — verified:
   - Unauthenticated `/api/documents` blocked (`401`) and spoofed `.pdf` (`MZ-NOT-A-PDF`) rejected (`400`)
   - Multi-document upload, SHA-256 deduplication (`deduplicatedCount === 1`), processing pipeline, status & field evidence endpoints, and human field approval (`COMPLETED`)
   - Strict cross-user isolation (`User B` receives `404` on `User A`'s document metadata, `/file` preview, `/extraction`, `/form-drafts/[id]`, and `DELETE`)
   - Cross-document conflict detection (`conflictsDetected >= 1`), `trustedDocumentId` selection, manual edits & validation (`POST /api/form-drafts/[id]/validate`)
   - Export confirmation enforcement (returns `400` without `confirmed=1`), real JSON & `%PDF-` export download with `confirmed=1`, and cascade delete leaving `/file` returning `404`
5. **Career Intelligence, Skill Gap, Assessments & Roadmap E2E (`node tests/live-career-intelligence-e2e.mjs`)**: Passed (`LIVE_CAREER_INTELLIGENCE_E2E_OK`, `exit code 0`) — verified unauth `401`, Career Profile partial save + explicit Document opt-in, Skill Gap report attribution, deterministic MCQ/Scenario assessment grading, Hybrid Roadmap task execution + time logging + selective phase regeneration preserving completed work & user notes, CSV/PDF export, archive/restore, analytics `careerIntelligence`, and cross-user `404` isolation.
6. **Floating AI Assistant E2E (`node tests/live-floating-assistant-e2e.mjs`)**: Passed (`LIVE_FLOATING_ASSISTANT_E2E_OK`, `exit code 0`) — verified `/`, `/features`, `/login` HTTP `200`, guest `GET /api/assistant/chat` zero data leak + `401` on `POST`, rejection of unconfigured/unlisted models (`400`), real Gemini SSE chat stream + `x-request-id` + persistence, cross-user `404` isolation on read/chat/delete, and owner cleanup.
7. **Career & Pipeline Analytics Endpoints (`/api/analytics/career`, `/api/analytics/pipeline`, `/api/analytics/export`)**: Passed live authenticated checks (`200` on career, pipeline, and `text/csv` export; `400` on invalid filters; `401` on unauthenticated export; `readiness=71`, `skillCov=90`, `statuses=8`, zero-denominator `null` rates verified in `tests/live-isolation.mjs`).
8. **Cross-User Isolation & Security (`node tests/live-isolation.mjs`)**: Passed (`exit code 0`) — verified cross-user read/update/delete rejection (`404`/`403`) on resumes, CRM applications, chat conversations, CSV export isolation, zero-data analytics consistency, and invalid upload rejection (`400`).
7. **Full 11-Journey Live E2E Suite (`node tests/live-e2e-full.mjs`)**: **Passed `11/11` (`exit code 0`)** *(run prior to the final analytics and document assistant expansion)*:
   - Journey 1: Temporary user registration, `/dashboard` (`200`), and `/api/dashboard/stats?range=30` (`200`, includes `charts.applicationsOverTime`)
   - Journey 2: Gemini Career Copilot conversation creation + live SSE stream (`event: done`)
   - Journey 3: Reload persisted conversation & verify saved messages (`GET /api/assistant/conversations/[id]`)
   - Journey 4: Real generated `.pdf` upload (`/api/resumes/upload`), AI + ATS analysis (`/api/analysis/resume`), and downloadable PDF export (`/api/analysis/resume/[id]/pdf`)
   - Journey 5: Invalid `.exe` upload rejected with HTTP `400`
   - Journey 6: Resume vs. job description match (`/api/analysis/job-match`)
   - Journey 7: Job Application CRM create (`201`) & status update (`200`)
   - Journey 8: Public GitHub validation (`/api/github/validate`) & persisted scan (`/api/github/scans` for `octocat/Hello-World`)
   - Journey 9: Configurable mock interview generation (`/api/interview/generate`) & answer evaluation (`/api/interview/feedback`)
   - Journey 10: User profile update (`PATCH /api/user/profile`) & logout (`POST /api/auth/logout`)
   - Journey 11: Peer account cross-user isolation checks + temporary user cleanup (`DELETE /api/user/account`)

---

## 3. Verification Boundaries & Known Remaining Items
- **Interactive Browser DevTools QA**: Automated Chrome DevTools browser session was blocked locally because Chrome was not running with `--remote-debugging-port` (`DevToolsActivePort` absent). Lighthouse scores and live browser screenshots were therefore not collected automatically.
- **Database Target**: Active local database is XAMPP MariaDB (`10.4.32` on `127.0.0.1:3306`); external Aiven MySQL hostname (`mysql-37ec536c-itxsurajofficial-3639.i.aivencloud.com:20680`) is currently powered off/unresolvable and should be powered on before cloud switchover.
- **ML Benchmark Dataset**: Bundled classifier metadata (`ml-service/artifacts/job_risk_metadata_v1.json`) reflects the 30-row curated synthetic fixture (`is_synthetic_fixture: true`, `8`-row test split); supply a full public EMSCAD CSV via `--dataset` for production research metrics.
