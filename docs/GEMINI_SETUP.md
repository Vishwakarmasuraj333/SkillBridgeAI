# Gemini API Setup — SkillBridge AI Assistant

## 1. Required Environment Variables
Set these in `.env` (never commit `.env` to Git):

```env
GEMINI_API_KEY="your-google-ai-studio-api-key"
GEMINI_MODEL="gemini-2.5-flash"
GEMINI_FALLBACK_MODEL="gemini-2.5-flash-lite"
```

## 2. SDK & Server-Only Security
- Uses the official `@google/genai` SDK (`GoogleGenAI`) strictly inside server-side Node.js route handlers and `src/lib/assistant/gemini-chat.ts`.
- Never expose `GEMINI_API_KEY` via `NEXT_PUBLIC_*`, browser bundles, API responses, or logs.

## 3. Unconfigured / Failure Behavior
- If `GEMINI_API_KEY` is missing, `/api/assistant/conversations/[id]/stream` returns HTTP `503` (`code: "MISSING_API_KEY"`) and the UI renders an explicit setup notice.
- Authentication errors (`401`/`403`) fail immediately without retrying.
- Transient errors (`429`, `504`, `502`) fall back cleanly from `GEMINI_MODEL` to `GEMINI_FALLBACK_MODEL` within bounded timeout (`45s`).
