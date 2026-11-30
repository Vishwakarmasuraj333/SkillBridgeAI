# Testing Strategy — SkillBridge AI 2.0

## 1. Layers Covered
1. **Type Safety & Static Analysis:**
   - `npx tsc --noEmit` (TypeScript strict mode verification across all `src/` routes, components, and libs).
   - `npm run lint` (ESLint with Next.js Core Web Vitals & TypeScript rules).
2. **Next.js Core Unit & Security Tests (`tests/core.test.mjs`):**
   - Deterministic ATS rubric scoring & component bounds.
   - GitHub URL parser validation (valid URLs, shorthand, rejecting non-GitHub hosts, HTTP, path traversal).
   - Secret scanner detection & immediate `[REDACTED_SECRET]` redaction.
   - HTML escaping against XSS payloads.
   - Rate limiter window enforcement & open-redirect sanitization.
   - Cookie parser handling `=` inside JWT/cookie values.
3. **Python ML Service Tests (`ml-service/tests/test_ml_service.py`):**
   - Text preprocessing & skill extraction.
   - Risk indicator matching.
   - Leakage-free stratified train/test split & deterministic seed reproducibility.
   - TF-IDF cosine similarity matcher.
   - FastAPI endpoint contract tests (`/health`, `/models`, `/predict/job-risk`, `422` validation rejection).
4. **Production Build Verification:**
   - `npm run build` (Next.js App Router production compile & route generation).
5. **Live Server Verification:**
   - Start Next.js server (`npm run dev`) and FastAPI ML service (`uvicorn`), verify HTTP `200` responses on public pages, `/api/health`, and ML `/health`.
