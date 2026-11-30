# Deployment & Local Run Guide — SkillBridge AI 2.0

## 1. Prerequisites
- Node.js `>= 20` and `npm`
- Python `>= 3.11` with `venv` (verified locally on Python `3.14.3`)
- MySQL 8+ or compatible TiDB cluster (`DATABASE_URL`)
- Google Gemini API Key (`GEMINI_API_KEY`) for live AI features

## 2. Environment Variables (`.env`)
Copy `.env.example` to `.env` (never commit `.env` to Git):
- `DATABASE_URL` — MySQL connection string (`mysql://user:pass@host:port/db?ssl-mode=REQUIRED`)
- `JWT_SECRET` — Strong random HMAC secret (64+ hex chars)
- `GEMINI_API_KEY` — Google AI Studio server key
- `GEMINI_MODEL` (`gemini-2.5-flash`) & `GEMINI_FALLBACK_MODEL` (`gemini-2.5-flash-lite`)
- Optional integrations: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_TOKEN`, `OPENAI_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_APP_URL`, `ML_SERVICE_URL` (`http://127.0.0.1:8001`).

## 3. Database Setup & Migrations
```powershell
npx prisma generate
npx prisma migrate deploy
```
For first-time development schema sync without migration history: `npx prisma db push`.

## 4. Python ML Service (`ml-service/`)
```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe scripts\train_job_risk.py
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```

## 5. Next.js Application
```powershell
npm install
npm run build
npm run dev      # development
# or:
npm run start    # production (NODE_ENV=production disables /api/debug/* with 404)
```

## 6. OAuth Callback & Security Checklist
- Authorized Google OAuth redirect URI: `${NEXT_PUBLIC_APP_URL}/api/auth/google/callback`
- Ensure `NODE_ENV=production` in hosted deployments (enforces `Secure` cookies and returns `404` on `/api/debug/*`).
- Promote an initial admin user safely via SQL update on `User.role = 'ADMIN'` rather than hardcoded backdoor credentials.
