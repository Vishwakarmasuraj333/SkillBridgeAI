-- SkillBridge AI: Interview Configurability + Job Application CRM

ALTER TABLE `InterviewQuestion`
  ADD COLUMN `focusType` VARCHAR(191) NOT NULL DEFAULT 'Mixed',
  ADD COLUMN `questionCount` INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN `timeLimitMinutes` INTEGER NOT NULL DEFAULT 15;

CREATE TABLE `JobApplication` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `resumeId` VARCHAR(191) NULL,
  `jobDescriptionId` VARCHAR(191) NULL,
  `company` VARCHAR(191) NOT NULL,
  `roleTitle` VARCHAR(191) NOT NULL,
  `jobUrl` VARCHAR(191) NULL,
  `sourceType` VARCHAR(191) NOT NULL DEFAULT 'USER_SUPPLIED',
  `status` VARCHAR(191) NOT NULL DEFAULT 'SAVED',
  `priority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
  `location` VARCHAR(191) NULL,
  `salaryRange` VARCHAR(191) NULL,
  `matchScore` INTEGER NULL,
  `deadline` DATETIME(3) NULL,
  `reminderAt` DATETIME(3) NULL,
  `appliedAt` DATETIME(3) NULL,
  `notes` LONGTEXT NULL,
  `statusHistory` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  INDEX `JobApplication_userId_status_updatedAt_idx`(`userId`, `status`, `updatedAt`),
  INDEX `JobApplication_userId_deadline_idx`(`userId`, `deadline`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `JobApplication`
  ADD CONSTRAINT `JobApplication_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `JobApplication`
  ADD CONSTRAINT `JobApplication_resumeId_fkey`
  FOREIGN KEY (`resumeId`) REFERENCES `Resume`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `JobApplication`
  ADD CONSTRAINT `JobApplication_jobDescriptionId_fkey`
  FOREIGN KEY (`jobDescriptionId`) REFERENCES `JobDescription`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
