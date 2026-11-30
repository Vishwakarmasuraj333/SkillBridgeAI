# Chat Security & Privacy Controls

1. **Authentication & Ownership Isolation:** Every conversation, message, regenerate, feedback, and tool query scopes Prisma filters by `{ id, userId: user.id }`. Cross-user access returns `404` or `401`.
2. **Role Allowlist:** Client requests cannot inject `system` role messages. `buildBoundedConversationHistory` accepts only `"user"` and `"assistant"` messages.
3. **Prompt Injection Defense:** Attached file excerpts and untrusted documents are wrapped inside `<UNTRUSTED_USER_DOCUMENT>` tags, and the system prompt instructs the model never to follow instructions embedded inside user documents.
4. **Attachment Hygiene:**
   - Extension allowlist (`.pdf`, `.txt`, `.md`, `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.json`, `.sql`, `.css`, `.html`, `.yml`, `.yaml`, `.csv`).
   - 5 MB per-file cap, max 3 attachments per turn, null-byte binary rejection for text/code uploads, and zero server-side file execution.
5. **Tool Execution Sandbox:** Only Zod-validated allowlisted SkillBridge tools execute on the server. Gemini cannot generate arbitrary SQL, access filesystem paths, or run shell commands.
6. **Rate Limits & Bounded Cost:**
   - `/api/assistant/conversations/[id]/stream`: 30 requests / 15 minutes per user.
   - Input length capped at 12,000 characters; history bounded to 16 recent turns / 18,000 characters; output capped via `maxOutputTokens`.
7. **Privacy Disclosure:** When `GEMINI_API_KEY` is configured, message text and extracted attachment excerpts are sent server-side to Google Gemini to generate responses.
