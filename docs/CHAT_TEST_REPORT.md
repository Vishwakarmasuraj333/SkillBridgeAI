# SkillBridge AI — Conversational Intelligence Test Report

Date: 2026-11-30  
Scope: Gemini Chat Service (`@google/genai`), Prompt/Context Guards, Attachment Validation, Tool Schema Validation, ESLint, TypeScript, Next.js Production Build, Python ML Service Tests, and Live HTTP Route Smoke Checks.

---

## 1. Automated Verification Summary

| Check | Command | Outcome | Notes |
| --- | --- | --- | --- |
| TypeScript Strict Check | `npx tsc --noEmit` | **PASS** (exit 0) | Full workspace typecheck after final assistant edits |
| Node Test Suite (`core` + `assistant`) | `npm test` (`node --test tests/core.test.mjs tests/assistant.test.mjs`) | **PASS** (12/12, 0 failed, 0 skipped) | 6 assistant unit tests + 6 platform/security tests; Gemini SDK transport uses injected mock stream |
| Assistant ESLint Check | `npx eslint src/lib/assistant src/components/assistant src/app/api/assistant src/app/dashboard/assistant` | **PASS** (0 errors, 0 warnings) | Verified against Next.js 16 + React 19 compiler rules |
| Python ML Service Tests | `ml-service\.venv\Scripts\pytest.exe -v` | **PASS** (5/5 passed in 4.40s) | Verified TF-IDF / linear ML pipeline and FastAPI test client |
| Next.js Production Build | `npm run build` | **PASS** (exit 0) | Prisma Client `v6.19.3` generated; `next build` (Turbopack `16.2.9`) compiled all static + dynamic routes |

---

## 2. Assistant Unit Test Cases (`tests/assistant.test.mjs`)

All 6 unit tests executed in `node --test`:

1. `Missing GEMINI_API_KEY throws explicit MISSING_API_KEY error` — verified fail-closed behavior without falling back to fake AI text.
2. `Error normalization marks auth failures non-retryable and rate limits retryable` — verified `INVALID_API_KEY` (`retryable: false`) vs `RATE_LIMITED` (`retryable: true`).
3. `Mocked Gemini stream emits incremental chunks, falls back on transient failure, and handles abort` — verified delta streaming, transient fallback from `gemini-2.5-flash` to `gemini-2.5-flash-lite`, and `ABORTED` cancellation handling using an injected mock stream client.
4. `Conversation context filters invalid roles, bounds history, and isolates untrusted docs` — verified role allowlisting (`user`/`assistant` only), 16-turn / char cap pruning, and `<UNTRUSTED_USER_DOCUMENT>` + `<TRUSTED_SKILLBRIDGE_TOOL_DATA>` prompt delimiters.
5. `Attachment validator enforces extension allowlist, size limits, and filename sanitization` — verified `.pdf` / `.txt` / `.ts` allowlist, `.exe` rejection, `>5MB` rejection, and path traversal filename sanitization.
6. `SkillBridge tool schema accepts allowlisted tools and rejects unknown tools` — verified Zod allowlist for workspace tools (`analyze_saved_resume`, etc.) and rejection of arbitrary tool names.

---

## 3. Live Server HTTP Smoke Checks

Tested against live background daemons (`ml-service` on `:8001` and `next dev` on `:3000`):

- `GET http://127.0.0.1:8001/health` → **200**
- `GET http://localhost:3000/` → **200**
- `GET http://localhost:3000/api/health` → **200**
- `GET http://localhost:3000/login` → **200**
- `GET http://localhost:3000/icon.svg` → **200**
- `GET http://localhost:3000/dashboard/assistant` → **307** (unauthenticated redirect to login)
- `GET http://localhost:3000/api/assistant/conversations` → **401** (fail-closed API auth guard)

---

## 4. Environment & Unconfigured Integrations (Honest Disclosure)

- **MySQL / Aiven (`DATABASE_URL`)**: The Aiven MySQL instance (`mysql-37ec536c-itxsurajofficial-3639.i.aivencloud.com:20680`) is currently **Powered off** in Aiven Console and failed DNS resolution during connectivity checks. Therefore:
  - `npx prisma generate` and `npm run build` succeeded offline.
  - Prisma schema migration execution (`npx prisma migrate deploy` / `db push`) against live MySQL and end-to-end authenticated DB persistence tests in a browser were **not executed** against a powered-off DB.
- **Live Gemini API (`GEMINI_API_KEY`)**: Not configured in local environment variables during automated testing; streaming retry/fallback paths were verified via injected mock streams, and missing-key handling was verified to throw an explicit configuration error rather than mocking AI output in production.
- **Legacy ESLint Debt Outside Assistant**: Pre-existing files outside `src/*/assistant` still have legacy `@typescript-eslint/no-explicit-any` warnings/errors in untouched v1 modules.
