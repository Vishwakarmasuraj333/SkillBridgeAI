# Database Schema Reference — SkillBridge AI 2.0

Engine: **MySQL 8 / TiDB Compatible** via **Prisma ORM v6.19.3**  
Schema source: [schema.prisma](file:///c:/Users/DK/Downloads/SkillBridge-ai-main/prisma/schema.prisma)

## Migrations Track

1. `prisma/migrations/20260702093047_init/migration.sql` — Initial core models (`User`, `Resume`, `JobDescription`, `ResumeAnalysis`, `InterviewQuestion`, `CoverLetter`, `ActivityLog`, `ResumeBuilderDocument`, `Payment`).
2. `prisma/migrations/20261130000000_skillbridge_v2/migration.sql` — v2.0 models (`Account`, `PasswordResetToken`, `ResumeVersion`, `RepositoryScan`, `RepositoryFinding`, `CareerRoadmap`, `CareerMilestone`, `MLExperiment`, `Notification`, `UsageRecord`, `ContactSubmission`, `InterviewAnswer`) and `User` security/profile columns (`role`, `themePreference`, `emailNotifications`, `emailVerifiedAt`, `targetRole`, `bio`, `avatarUrl`).
3. `prisma/migrations/20261130010000_assistant_chat/migration.sql` — Conversational Copilot models (`ChatConversation`, `ChatMessage`, `ChatFeedback`).
4. `prisma/migrations/20261130020000_job_applications_and_interviews/migration.sql` — Interview configuration columns (`focusType`, `questionCount`, `timeLimitMinutes` on `InterviewQuestion`) and Job Application CRM (`JobApplication`).

## Core Entity Groups

- **Identity & Auth**: `User` (`id`, `email` unique, `password`, `role`, `isPremium`), `Account` (unique `[provider, providerAccountId]`), `PasswordResetToken` (indexed `tokenHash`, `expiresAt`).
- **Resume & Matching**: `Resume`, `JobDescription`, `ResumeAnalysis`, `CoverLetter`, `ResumeBuilderDocument`, `ResumeVersion`.
- **Job Application CRM**: `JobApplication` (indexed on `[userId, status, updatedAt]` and `[userId, deadline]`; tracks `status`, `priority`, `deadline`, `reminderAt`, `appliedAt`, `matchScore`, `sourceType`, `notes`, `statusHistory`).
- **Conversational Copilot**: `ChatConversation` (indexed `[userId, archivedAt, lastMessageAt]`), `ChatMessage` (indexed `[conversationId, createdAt]`, status `COMPLETED|STREAMING|INTERRUPTED|FAILED`), `ChatFeedback` (unique `[messageId, userId]`).
- **Interviews & Learning**: `InterviewQuestion`, `InterviewAnswer`, `CareerRoadmap`, `CareerMilestone`.
- **GitHub & ML & Telemetry**: `RepositoryScan`, `RepositoryFinding`, `MLExperiment`, `Notification`, `UsageRecord`, `ActivityLog`, `ContactSubmission`.

Every user-owned record enforces server-side scoping (`where: { id, userId: user.id }`) across route handlers.
