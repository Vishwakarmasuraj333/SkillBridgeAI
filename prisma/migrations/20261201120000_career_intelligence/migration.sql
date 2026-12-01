-- Career Intelligence, Skill Gap Scoring, Personalized Roadmap Execution & Assessment Engine
-- Safe additive migration matching prisma/schema.prisma

ALTER TABLE `CareerRoadmap`
  ADD COLUMN `title` VARCHAR(191) NULL,
  ADD COLUMN `goalType` VARCHAR(191) NOT NULL DEFAULT 'ROLE_TRANSITION',
  ADD COLUMN `interviewPrepPlan` JSON NULL,
  ADD COLUMN `dataSourcesSummary` JSON NULL,
  ADD COLUMN `adaptationSuggestions` JSON NULL,
  ADD COLUMN `currentVersion` INT NOT NULL DEFAULT 1,
  ADD COLUMN `weeklyHoursBudget` INT NOT NULL DEFAULT 8,
  ADD COLUMN `targetDeadline` DATETIME(3) NULL,
  ADD COLUMN `estimatedTotalHours` DOUBLE NOT NULL DEFAULT 0,
  ADD COLUMN `estimatedCompletionDate` DATETIME(3) NULL,
  ADD COLUMN `archivedAt` DATETIME(3) NULL;

CREATE INDEX `CareerRoadmap_userId_status_createdAt_idx` ON `CareerRoadmap`(`userId`, `status`, `createdAt`);

ALTER TABLE `CareerMilestone`
  ADD COLUMN `phaseId` VARCHAR(191) NULL,
  ADD COLUMN `deliverable` TEXT NULL,
  ADD COLUMN `reviewCriteria` TEXT NULL,
  ADD COLUMN `dependencyIds` JSON NULL,
  ADD COLUMN `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING';

CREATE INDEX `CareerMilestone_phaseId_idx` ON `CareerMilestone`(`phaseId`);

CREATE TABLE `CareerProfile` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `targetRole` VARCHAR(191) NULL,
  `currentRole` VARCHAR(191) NULL,
  `educationSummary` TEXT NULL,
  `experienceLevel` VARCHAR(191) NOT NULL DEFAULT 'JUNIOR',
  `technicalSkills` JSON NOT NULL,
  `projectsEvidence` JSON NULL,
  `certifications` JSON NULL,
  `preferredDomains` JSON NULL,
  `weeklyHoursAvailable` INT NOT NULL DEFAULT 8,
  `targetTimelineWeeks` INT NULL,
  `targetCompletionDate` DATETIME(3) NULL,
  `learningPreferences` JSON NULL,
  `preferredLanguage` VARCHAR(191) NOT NULL DEFAULT 'en',
  `explanationLevel` VARCHAR(191) NOT NULL DEFAULT 'INTERMEDIATE',
  `careerGoals` TEXT NULL,
  `constraints` TEXT NULL,
  `approvedResumeIds` JSON NULL,
  `approvedDocumentIds` JSON NULL,
  `onboardingCompleted` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `CareerProfile_userId_key`(`userId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `CareerProfile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SkillDefinition` (
  `id` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `canonicalName` VARCHAR(191) NOT NULL,
  `category` VARCHAR(191) NOT NULL,
  `aliases` JSON NOT NULL,
  `prerequisiteSlugs` JSON NOT NULL,
  `description` TEXT NULL,
  `defaultResources` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `SkillDefinition_slug_key`(`slug`),
  INDEX `SkillDefinition_category_idx`(`category`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoleTemplate` (
  `id` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `version` VARCHAR(191) NOT NULL DEFAULT '1.0.0',
  `domain` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `isSystem` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `RoleTemplate_slug_key`(`slug`),
  INDEX `RoleTemplate_domain_idx`(`domain`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoleSkillRequirement` (
  `id` VARCHAR(191) NOT NULL,
  `roleTemplateId` VARCHAR(191) NOT NULL,
  `skillSlug` VARCHAR(191) NOT NULL,
  `importance` VARCHAR(191) NOT NULL DEFAULT 'REQUIRED',
  `importanceWeight` DOUBLE NOT NULL DEFAULT 1.0,
  `targetProficiency` INT NOT NULL DEFAULT 3,
  `recommendedOrder` INT NOT NULL DEFAULT 1,
  `rationale` TEXT NULL,
  UNIQUE INDEX `RoleSkillRequirement_roleTemplateId_skillSlug_key`(`roleTemplateId`, `skillSlug`),
  INDEX `RoleSkillRequirement_skillSlug_idx`(`skillSlug`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RoleSkillRequirement_roleTemplateId_fkey` FOREIGN KEY (`roleTemplateId`) REFERENCES `RoleTemplate`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SkillEvidence` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `skillSlug` VARCHAR(191) NOT NULL,
  `canonicalName` VARCHAR(191) NOT NULL,
  `evidenceType` VARCHAR(191) NOT NULL,
  `proficiencyLevel` INT NOT NULL DEFAULT 0,
  `confidence` DOUBLE NOT NULL DEFAULT 0.5,
  `sourceRef` JSON NULL,
  `verifiedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `staleAfterDays` INT NOT NULL DEFAULT 180,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `SkillEvidence_userId_skillSlug_evidenceType_key`(`userId`, `skillSlug`, `evidenceType`),
  INDEX `SkillEvidence_userId_skillSlug_idx`(`userId`, `skillSlug`),
  PRIMARY KEY (`id`),
  CONSTRAINT `SkillEvidence_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SkillAssessmentSession` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `version` VARCHAR(191) NOT NULL DEFAULT '1.0.0',
  `skillSlug` VARCHAR(191) NOT NULL,
  `roleTitle` VARCHAR(191) NULL,
  `assessmentMode` VARCHAR(191) NOT NULL DEFAULT 'MIXED',
  `status` VARCHAR(191) NOT NULL DEFAULT 'IN_PROGRESS',
  `questionSet` JSON NOT NULL,
  `scorePct` INT NULL,
  `derivedProficiency` INT NULL,
  `weakTopics` JSON NULL,
  `artifactUrl` VARCHAR(191) NULL,
  `mentorNotes` TEXT NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `SkillAssessmentSession_userId_skillSlug_createdAt_idx`(`userId`, `skillSlug`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `SkillAssessmentSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `SkillAssessmentResponse` (
  `id` VARCHAR(191) NOT NULL,
  `sessionId` VARCHAR(191) NOT NULL,
  `questionId` VARCHAR(191) NOT NULL,
  `skillSlug` VARCHAR(191) NOT NULL,
  `promptText` TEXT NOT NULL,
  `userAnswer` TEXT NOT NULL,
  `isCorrect` BOOLEAN NULL,
  `explanation` TEXT NULL,
  `pointsAwarded` DOUBLE NOT NULL DEFAULT 0,
  `maxPoints` DOUBLE NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `SkillAssessmentResponse_sessionId_idx`(`sessionId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `SkillAssessmentResponse_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `SkillAssessmentSession`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoadmapVersion` (
  `id` VARCHAR(191) NOT NULL,
  `roadmapId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `versionNumber` INT NOT NULL,
  `inputSnapshot` JSON NOT NULL,
  `gapSnapshot` JSON NOT NULL,
  `planSnapshot` JSON NOT NULL,
  `changeSummary` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `RoadmapVersion_roadmapId_versionNumber_key`(`roadmapId`, `versionNumber`),
  INDEX `RoadmapVersion_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RoadmapVersion_roadmapId_fkey` FOREIGN KEY (`roadmapId`) REFERENCES `CareerRoadmap`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RoadmapVersion_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoadmapPhase` (
  `id` VARCHAR(191) NOT NULL,
  `roadmapId` VARCHAR(191) NOT NULL,
  `phaseOrder` INT NOT NULL,
  `phaseKey` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'NOT_STARTED',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `RoadmapPhase_roadmapId_phaseOrder_idx`(`roadmapId`, `phaseOrder`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RoadmapPhase_roadmapId_fkey` FOREIGN KEY (`roadmapId`) REFERENCES `CareerRoadmap`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoadmapTask` (
  `id` VARCHAR(191) NOT NULL,
  `roadmapId` VARCHAR(191) NOT NULL,
  `phaseId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `taskOrder` INT NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `skillSlug` VARCHAR(191) NULL,
  `taskType` VARCHAR(191) NOT NULL DEFAULT 'STUDY',
  `status` VARCHAR(191) NOT NULL DEFAULT 'NOT_STARTED',
  `estimatedHours` DOUBLE NOT NULL DEFAULT 2,
  `actualHoursSpent` DOUBLE NOT NULL DEFAULT 0,
  `dueDate` DATETIME(3) NULL,
  `blockerNote` TEXT NULL,
  `userNotes` TEXT NULL,
  `completionCriteria` TEXT NULL,
  `deliverable` TEXT NULL,
  `prerequisiteTaskIds` JSON NULL,
  `resources` JSON NULL,
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `RoadmapTask_roadmapId_phaseId_taskOrder_idx`(`roadmapId`, `phaseId`, `taskOrder`),
  INDEX `RoadmapTask_userId_status_idx`(`userId`, `status`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RoadmapTask_roadmapId_fkey` FOREIGN KEY (`roadmapId`) REFERENCES `CareerRoadmap`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RoadmapTask_phaseId_fkey` FOREIGN KEY (`phaseId`) REFERENCES `RoadmapPhase`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RoadmapTask_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RoadmapProgressEvent` (
  `id` VARCHAR(191) NOT NULL,
  `roadmapId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `taskId` VARCHAR(191) NULL,
  `eventType` VARCHAR(191) NOT NULL,
  `hoursLogged` DOUBLE NULL,
  `details` TEXT NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `RoadmapProgressEvent_roadmapId_createdAt_idx`(`roadmapId`, `createdAt`),
  INDEX `RoadmapProgressEvent_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RoadmapProgressEvent_roadmapId_fkey` FOREIGN KEY (`roadmapId`) REFERENCES `CareerRoadmap`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `RoadmapProgressEvent_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `CareerMilestone`
  ADD CONSTRAINT `CareerMilestone_phaseId_fkey` FOREIGN KEY (`phaseId`) REFERENCES `RoadmapPhase`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
