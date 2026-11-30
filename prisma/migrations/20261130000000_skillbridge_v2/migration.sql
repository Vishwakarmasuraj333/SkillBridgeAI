-- SkillBridge AI 2.0 Additive Migration
-- Captures ResumeBuilderDocument, Payment, Resume metadata, User preferences, OAuth, GitHub Analyzer, Career Roadmap, ML Experiments, Notifications, Usage, and Contact tables.

-- Alter User table
ALTER TABLE `User`
  ADD COLUMN `avatarUrl` VARCHAR(191) NULL,
  ADD COLUMN `role` VARCHAR(191) NOT NULL DEFAULT 'USER',
  ADD COLUMN `themePreference` VARCHAR(191) NOT NULL DEFAULT 'dark',
  ADD COLUMN `emailNotifications` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `emailVerifiedAt` DATETIME(3) NULL,
  ADD COLUMN `targetRole` VARCHAR(191) NULL,
  ADD COLUMN `bio` TEXT NULL,
  ADD COLUMN `isPremium` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `premiumUntil` DATETIME(3) NULL;

-- Alter Resume table
ALTER TABLE `Resume`
  ADD COLUMN `mimeType` VARCHAR(191) NULL,
  ADD COLUMN `extractionMethod` VARCHAR(191) NULL;

-- CreateTable Account
CREATE TABLE `Account` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(191) NOT NULL,
  `providerAccountId` VARCHAR(191) NOT NULL,
  `scope` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Account_provider_providerAccountId_key`(`provider`, `providerAccountId`),
  INDEX `Account_userId_idx`(`userId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable PasswordResetToken
CREATE TABLE `PasswordResetToken` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tokenHash` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `usedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PasswordResetToken_tokenHash_key`(`tokenHash`),
  INDEX `PasswordResetToken_userId_idx`(`userId`),
  INDEX `PasswordResetToken_expiresAt_idx`(`expiresAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable InterviewAnswer
CREATE TABLE `InterviewAnswer` (
  `id` VARCHAR(191) NOT NULL,
  `sessionId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `questionIndex` INTEGER NOT NULL,
  `questionText` TEXT NOT NULL,
  `userAnswer` LONGTEXT NOT NULL,
  `feedback` JSON NULL,
  `score` INTEGER NULL,
  `followUpQuestion` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `InterviewAnswer_sessionId_idx`(`sessionId`),
  INDEX `InterviewAnswer_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable ResumeBuilderDocument
CREATE TABLE `ResumeBuilderDocument` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `resumeId` VARCHAR(191) NULL,
  `title` VARCHAR(191) NOT NULL,
  `templateId` VARCHAR(191) NOT NULL,
  `templateType` VARCHAR(191) NOT NULL,
  `structuredData` JSON NOT NULL,
  `sectionOrder` JSON NULL,
  `htmlSnapshot` LONGTEXT NULL,
  `pdfUrl` VARCHAR(191) NULL,
  `isPremium` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `ResumeBuilderDocument_userId_updatedAt_idx`(`userId`, `updatedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable ResumeVersion
CREATE TABLE `ResumeVersion` (
  `id` VARCHAR(191) NOT NULL,
  `documentId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `versionNumber` INTEGER NOT NULL,
  `templateId` VARCHAR(191) NOT NULL,
  `structuredData` JSON NOT NULL,
  `note` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `ResumeVersion_documentId_createdAt_idx`(`documentId`, `createdAt`),
  INDEX `ResumeVersion_userId_idx`(`userId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable Payment
CREATE TABLE `Payment` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(191) NOT NULL DEFAULT 'RAZORPAY',
  `razorpayOrderId` VARCHAR(191) NULL,
  `razorpayPaymentId` VARCHAR(191) NULL,
  `razorpaySignature` VARCHAR(191) NULL,
  `amount` INTEGER NOT NULL,
  `currency` VARCHAR(191) NOT NULL DEFAULT 'INR',
  `status` VARCHAR(191) NOT NULL,
  `plan` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `Payment_userId_createdAt_idx`(`userId`, `createdAt`),
  INDEX `Payment_razorpayOrderId_idx`(`razorpayOrderId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable RepositoryScan
CREATE TABLE `RepositoryScan` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `owner` VARCHAR(191) NOT NULL,
  `repo` VARCHAR(191) NOT NULL,
  `repoUrl` VARCHAR(191) NOT NULL,
  `defaultBranch` VARCHAR(191) NOT NULL DEFAULT 'main',
  `visibility` VARCHAR(191) NOT NULL DEFAULT 'public',
  `primaryLanguage` VARCHAR(191) NULL,
  `languages` JSON NULL,
  `stars` INTEGER NOT NULL DEFAULT 0,
  `forks` INTEGER NOT NULL DEFAULT 0,
  `openIssues` INTEGER NOT NULL DEFAULT 0,
  `license` VARCHAR(191) NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'COMPLETED',
  `overallScore` INTEGER NOT NULL DEFAULT 0,
  `categoryScores` JSON NULL,
  `summary` LONGTEXT NULL,
  `architectureNotes` LONGTEXT NULL,
  `skillEvidence` JSON NULL,
  `interviewQuestions` JSON NULL,
  `readmeReview` JSON NULL,
  `codebaseMetrics` JSON NULL,
  `aiModel` VARCHAR(191) NULL,
  `errorMessage` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `RepositoryScan_userId_createdAt_idx`(`userId`, `createdAt`),
  INDEX `RepositoryScan_owner_repo_idx`(`owner`, `repo`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable RepositoryFinding
CREATE TABLE `RepositoryFinding` (
  `id` VARCHAR(191) NOT NULL,
  `scanId` VARCHAR(191) NOT NULL,
  `category` VARCHAR(191) NOT NULL,
  `severity` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `filePath` VARCHAR(191) NULL,
  `lineNumber` INTEGER NULL,
  `remediation` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `RepositoryFinding_scanId_severity_idx`(`scanId`, `severity`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable CareerRoadmap
CREATE TABLE `CareerRoadmap` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `targetRole` VARCHAR(191) NOT NULL,
  `currentSkills` JSON NOT NULL,
  `missingSkills` JSON NOT NULL,
  `skillGapSummary` LONGTEXT NULL,
  `weeklyPlan` JSON NOT NULL,
  `projectSuggestions` JSON NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `CareerRoadmap_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable CareerMilestone
CREATE TABLE `CareerMilestone` (
  `id` VARCHAR(191) NOT NULL,
  `roadmapId` VARCHAR(191) NOT NULL,
  `weekNumber` INTEGER NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `category` VARCHAR(191) NOT NULL DEFAULT 'SKILL',
  `isCompleted` BOOLEAN NOT NULL DEFAULT false,
  `completedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `CareerMilestone_roadmapId_weekNumber_idx`(`roadmapId`, `weekNumber`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable MLExperiment
CREATE TABLE `MLExperiment` (
  `id` VARCHAR(191) NOT NULL,
  `modelName` VARCHAR(191) NOT NULL,
  `version` VARCHAR(191) NOT NULL,
  `datasetName` VARCHAR(191) NOT NULL,
  `datasetSize` INTEGER NOT NULL,
  `metrics` JSON NOT NULL,
  `confusionMatrix` JSON NULL,
  `notes` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `MLExperiment_modelName_createdAt_idx`(`modelName`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable Notification
CREATE TABLE `Notification` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `type` VARCHAR(191) NOT NULL DEFAULT 'INFO',
  `isRead` BOOLEAN NOT NULL DEFAULT false,
  `link` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `Notification_userId_isRead_createdAt_idx`(`userId`, `isRead`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable UsageRecord
CREATE TABLE `UsageRecord` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `feature` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(191) NOT NULL,
  `model` VARCHAR(191) NULL,
  `tokensOrUnits` INTEGER NOT NULL DEFAULT 1,
  `status` VARCHAR(191) NOT NULL DEFAULT 'SUCCESS',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `UsageRecord_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable ContactSubmission
CREATE TABLE `ContactSubmission` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `subject` VARCHAR(191) NOT NULL,
  `message` LONGTEXT NOT NULL,
  `userId` VARCHAR(191) NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'NEW',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `ContactSubmission_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex on existing tables
CREATE INDEX `Resume_userId_createdAt_idx` ON `Resume`(`userId`, `createdAt`);
CREATE INDEX `JobDescription_userId_createdAt_idx` ON `JobDescription`(`userId`, `createdAt`);
CREATE INDEX `ResumeAnalysis_userId_type_createdAt_idx` ON `ResumeAnalysis`(`userId`, `type`, `createdAt`);
CREATE INDEX `InterviewQuestion_userId_createdAt_idx` ON `InterviewQuestion`(`userId`, `createdAt`);
CREATE INDEX `CoverLetter_userId_createdAt_idx` ON `CoverLetter`(`userId`, `createdAt`);
CREATE INDEX `ActivityLog_userId_createdAt_idx` ON `ActivityLog`(`userId`, `createdAt`);

-- AddForeignKey
ALTER TABLE `Account` ADD CONSTRAINT `Account_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `PasswordResetToken` ADD CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `InterviewAnswer` ADD CONSTRAINT `InterviewAnswer_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `InterviewQuestion`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `InterviewAnswer` ADD CONSTRAINT `InterviewAnswer_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ResumeBuilderDocument` ADD CONSTRAINT `ResumeBuilderDocument_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ResumeBuilderDocument` ADD CONSTRAINT `ResumeBuilderDocument_resumeId_fkey` FOREIGN KEY (`resumeId`) REFERENCES `Resume`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `ResumeVersion` ADD CONSTRAINT `ResumeVersion_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `ResumeBuilderDocument`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `ResumeVersion` ADD CONSTRAINT `ResumeVersion_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `RepositoryScan` ADD CONSTRAINT `RepositoryScan_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `RepositoryFinding` ADD CONSTRAINT `RepositoryFinding_scanId_fkey` FOREIGN KEY (`scanId`) REFERENCES `RepositoryScan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `CareerRoadmap` ADD CONSTRAINT `CareerRoadmap_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `CareerMilestone` ADD CONSTRAINT `CareerMilestone_roadmapId_fkey` FOREIGN KEY (`roadmapId`) REFERENCES `CareerRoadmap`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `UsageRecord` ADD CONSTRAINT `UsageRecord_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
