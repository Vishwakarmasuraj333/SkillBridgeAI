# Chat API Reference — SkillBridge AI Assistant

All endpoints require an authenticated user session (`HttpOnly` cookie `token` or `Authorization: Bearer <jwt>`) and enforce `userId` ownership checks.

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/assistant/conversations?q=&archived=&cursor=&limit=` | Cursor-paginated conversation list with search and archive filter. |
| `POST` | `/api/assistant/conversations` | Create a new conversation thread. |
| `GET` | `/api/assistant/conversations/[id]` | Load conversation metadata, cursor-paginated messages, and user feedback. |
| `PATCH` | `/api/assistant/conversations/[id]` | Rename (`title`), pin (`isPinned`), archive (`archived`), or clear messages (`clearMessages`). |
| `DELETE` | `/api/assistant/conversations/[id]` | Permanently delete conversation and cascading messages. |
| `POST` | `/api/assistant/conversations/[id]/stream` | Stream Gemini response over SSE (`meta`, `delta`, `done`, `interrupted`, `error`), persisting messages & usage. |
| `POST` | `/api/assistant/messages/[id]/regenerate` | Re-stream a response for an existing assistant message. |
| `POST` | `/api/assistant/messages/[id]/feedback` | Upsert `UP` or `DOWN` rating (`ChatFeedback`). |
| `POST` | `/api/assistant/attachments/extract` | Validate and extract text from `.pdf`, `.txt`, `.md`, and allowlisted code files (max 5 MB). |
| `POST` | `/api/assistant/tools/execute` | Execute an allowlisted SkillBridge workspace tool (`list_user_resumes`, `analyze_saved_resume`, `list_github_scans`, `review_github_scan`, `get_latest_ml_experiment`, `open_dashboard_route`). |
