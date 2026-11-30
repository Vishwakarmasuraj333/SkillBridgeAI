# Baseline Verification Snapshot — SkillBridge AI

Recorded prior to final Phase 7/10 enhancements (see `docs/TEST_REPORT.md` for latest post-upgrade results):

- **Baseline Audit Highlights (`PROJECT_AUDIT.md`)**:
  - Identified legacy `@google/generative-ai` usage vs `@google/genai`, `210` ESLint errors/warnings across legacy v1 routes/components, stale `README.md` referencing Prisma v7 / Gemini 1.5 Flash, missing Job Application CRM persistence, missing Resume Analysis PDF report download, missing user JSON export and `ADMIN` overview console, and lack of visual analytics charts on `/dashboard`.
  - Identified environment blocker on external Aiven MySQL (powered off), later mitigated locally via XAMPP MariaDB (`127.0.0.1:3306/skillbridge_db`).
