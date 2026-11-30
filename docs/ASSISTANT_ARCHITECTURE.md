# SkillBridge AI Conversational Intelligence — Architecture

## 1. Overview
The SkillBridge AI Assistant (`/dashboard/assistant` and `/dashboard/assistant/[conversationId]`) is integrated natively into the Next.js 16 App Router dashboard and backed by Prisma MySQL persistence and the official `@google/genai` SDK.

```text
Browser (AssistantWorkspace.tsx + MarkdownMessage.tsx)
   │  POST /api/assistant/conversations/[id]/stream (SSE)
   │  POST /api/assistant/attachments/extract
   │  GET/POST/PATCH/DELETE /api/assistant/conversations*
   ▼
Next.js Route Handlers (Authenticated via HttpOnly JWT Cookie)
   ├── src/lib/assistant/context.ts      (Bounded history, delimiters, title helper)
   ├── src/lib/assistant/attachments.ts  (PDF/TXT/MD/Code allowlist + extraction)
   ├── src/lib/assistant/tools.ts        (Zod-validated SkillBridge tool registry)
   ├── src/lib/assistant/gemini-chat.ts  (@google/genai streaming, timeout, retry)
   └── Prisma ORM -> ChatConversation, ChatMessage, ChatFeedback, UsageRecord
```

## 2. Streaming Lifecycle
1. Client posts message (+ optional extracted attachment metadata & selected SkillBridge tool) to `/api/assistant/conversations/[id]/stream`.
2. Server validates input with Zod, enforces per-user rate limit, checks `GEMINI_API_KEY` availability, persists the `user` message and a `STREAMING` `assistant` row, and opens a `text/event-stream` `ReadableStream`.
3. Incremental chunks from `ai.models.generateContentStream(...)` emit `event: delta` SSE frames to the browser.
4. On completion, the `assistant` message is updated to `COMPLETED` with model and provider `tokenUsage` metadata in a Prisma transaction, and `event: done` is emitted.
5. On client `AbortController` cancellation, the server updates the message status to `INTERRUPTED` preserving partial text; on provider failure, it records `FAILED` and emits `event: error`.
