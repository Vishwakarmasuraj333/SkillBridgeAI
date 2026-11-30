# Known Limitations & Incomplete Setup Disclosures

1. **Database Instance Status (Environment):**
   - The previously referenced Aiven MySQL instance (`mysql-37ec536c-itxsurajofficial-3639.i.aivencloud.com:20680`) was **Powered off** in Aiven Console and failed DNS lookup during session checks.
   - As a result, `npx prisma generate` and `npx next build` succeeded offline, while running `npx prisma migrate deploy` and end-to-end authenticated CRUD tests against live MySQL remain **unexecuted** until a live database is powered on and configured in `.env`.

2. **External Provider Keys (Not Stored in Repository):**
   - Live Gemini API (`GEMINI_API_KEY`), Google OAuth (`GOOGLE_CLIENT_ID`/`SECRET`), GitHub PAT (`GITHUB_TOKEN`), and Razorpay keys are intentionally excluded from Git.
   - Unit tests for Gemini streaming/fallback/abort used an injected mock client (`tests/assistant.test.mjs`) and were **not** executed against live Gemini API endpoints.

3. **ML Dataset Size & Generalization:**
   - The bundled dataset (`ml-service/datasets/job_risk_sample_fixture.csv`) is a 30-row synthetic testing fixture (`is_synthetic_fixture: true`). Observed `1.0` test metrics validate pipeline correctness only and must not be represented in academic viva claims as real-world EMSCAD generalization.

4. **Browser & Visual QA Coverage:**
   - HTTP routes and production build (`next build` + `next start -p 3001`) were verified directly via HTTP requests (`200` on public routes/assets, `307` redirect on protected pages, `401` on protected APIs, `404` on `/api/debug/db`).
   - Automated Playwright headless browser end-to-end UI tests across viewports and screen-reader assistive technology audits are not configured in `package.json`.

5. **Windows Lock Note During Rebuild:**
   - When an already-running `next dev` process locks `node_modules/.prisma/client/query_engine-windows.dll.node`, running `prisma generate` again while that server runs yields `EPERM`. Stop the Next process before regenerating Prisma Client.
