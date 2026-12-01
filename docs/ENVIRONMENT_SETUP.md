# Environment Setup Guide — SkillBridge AI 2.0

## 1. Create `.env` from Template
Copy `.env.example` to `.env` in the workspace root (`c:\Users\DK\Downloads\SkillBridge-ai-main\.env`). Never commit `.env`.

## 2. Mandatory Configuration (Database & Auth)
- `DATABASE_URL`: MySQL 8+ or TiDB Cloud connection string (e.g. `mysql://user:pass@localhost:3306/skillbridge_db`).
- `JWT_SECRET`: Strong random secret (`>= 16` chars, recommended 32+ hex bytes). Required in production.
- `APP_URL`: Base URL (default `http://localhost:3000`).

Initialize database schema:
```bash
npx prisma generate
npx prisma db push
# Optional development-only sample seed:
node prisma/seed.mjs
```

## 3. AI Provider Configuration
- `GEMINI_API_KEY`: Google AI Studio key.
- `GEMINI_MODEL`: Default `gemini-2.5-flash`.
- `OPENAI_API_KEY` (optional fallback) & `OPENAI_MODEL` (default `gpt-4o-mini`).
- `AI_DEMO_MODE`: Keep `"false"` in production. Only set `"true"` locally if intentionally testing UI flows without API keys.

## 4. Google OAuth 2.0 Setup (Optional)
1. Create an OAuth 2.0 Web Client in Google Cloud Console.
2. Add Authorized Redirect URI: `http://localhost:3000/api/auth/google/callback` (or your `APP_URL` callback).
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`.

## 5. GitHub Repository Analyzer (Optional Token)
- Public repositories work without authentication up to GitHub's unauthenticated rate limit (60 requests/hr/IP).
- Set `GITHUB_TOKEN` (fine-grained read-only public access token) to increase API rate limits to 5,000 requests/hr.

## 6. AI Document Understanding & Private File Storage
- `DOCUMENT_STORAGE_DIR`: Private server disk folder outside `public/` (default `.storage/documents`).
- `DOCUMENT_MAX_FILE_BYTES`: Per-file upload limit in bytes (default `10485760` = 10 MB).
- `DOCUMENT_MAX_USER_QUOTA_BYTES`: Per-user cumulative storage quota in bytes (default `52428800` = 50 MB).
- `DOCUMENT_MAX_PAGES`: Maximum PDF page count accepted during structural validation (default `25`).
- `DOCUMENT_RETENTION_DAYS`: Document retention window in days (default `30`).
- **OCR Note:** Scanned/image-only PDFs and images (`PNG`, `JPEG`, `WEBP`) require a configured `GEMINI_API_KEY` for AI OCR extraction; plain text (`TXT`), digital PDFs (`PDF`), and Word (`DOCX`) files also extract deterministically without OCR.

## 7. Career Intelligence & Evidence Freshness
- `CAREER_EVIDENCE_STALE_DAYS`: Number of days before prior skill evidence is flagged `OUTDATED` for reassessment (default `180`).

## 8. Python ML Service (`ml-service/`)
- `ML_SERVICE_URL`: Default `http://127.0.0.1:8001`.
Start the service:
```bash
cd ml-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
```
