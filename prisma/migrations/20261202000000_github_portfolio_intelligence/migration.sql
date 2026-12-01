-- GitHub Portfolio Intelligence & Repository Analytics Dashboard
-- Additive migration matching prisma/schema.prisma

CREATE TABLE `GitHubRepositorySnapshot` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `githubId` INT NULL,
  `owner` VARCHAR(191) NOT NULL,
  `repo` VARCHAR(191) NOT NULL,
  `fullName` VARCHAR(191) NOT NULL,
  `repoUrl` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `defaultBranch` VARCHAR(191) NOT NULL DEFAULT 'main',
  `visibility` VARCHAR(191) NOT NULL DEFAULT 'public',
  `isPrivate` BOOLEAN NOT NULL DEFAULT false,
  `isFork` BOOLEAN NOT NULL DEFAULT false,
  `isArchived` BOOLEAN NOT NULL DEFAULT false,
  `primaryLanguage` VARCHAR(191) NULL,
  `languages` JSON NULL,
  `sizeKb` INT NULL,
  `stars` INT NOT NULL DEFAULT 0,
  `forks` INT NOT NULL DEFAULT 0,
  `openIssues` INT NULL,
  `license` VARCHAR(191) NULL,
  `topics` JSON NULL,
  `repoCreatedAt` DATETIME(3) NULL,
  `repoUpdatedAt` DATETIME(3) NULL,
  `pushedAt` DATETIME(3) NULL,
  `lastFetchedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `GitHubRepositorySnapshot_userId_owner_repo_key`(`userId`, `owner`, `repo`),
  INDEX `GitHubRepositorySnapshot_userId_repoUpdatedAt_idx`(`userId`, `repoUpdatedAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `GitHubRepositorySnapshot_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RepositoryScanJob` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `targetUsername` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'QUEUED',
  `totalRepos` INT NOT NULL DEFAULT 0,
  `queuedCount` INT NOT NULL DEFAULT 0,
  `runningCount` INT NOT NULL DEFAULT 0,
  `completedCount` INT NOT NULL DEFAULT 0,
  `failedCount` INT NOT NULL DEFAULT 0,
  `skippedCount` INT NOT NULL DEFAULT 0,
  `concurrency` INT NOT NULL DEFAULT 2,
  `cancelRequested` BOOLEAN NOT NULL DEFAULT false,
  `items` JSON NULL,
  `startedAt` DATETIME(3) NULL,
  `completedAt` DATETIME(3) NULL,
  `errorMessage` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `RepositoryScanJob_userId_createdAt_idx`(`userId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `RepositoryScanJob_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `RepositoryScan`
  ADD COLUMN `repositoryId` VARCHAR(191) NULL,
  ADD COLUMN `jobId` VARCHAR(191) NULL,
  ADD COLUMN `rubricVersion` VARCHAR(191) NOT NULL DEFAULT '2.0.0',
  ADD COLUMN `scanScope` VARCHAR(191) NOT NULL DEFAULT 'FULL',
  ADD COLUMN `methodology` JSON NULL,
  ADD COLUMN `commitActivity` JSON NULL,
  ADD COLUMN `testExecution` JSON NULL,
  ADD COLUMN `aiStatus` VARCHAR(191) NOT NULL DEFAULT 'UNAVAILABLE',
  ADD COLUMN `durationMs` INT NULL,
  ADD COLUMN `scannedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);

CREATE INDEX `RepositoryScan_repositoryId_createdAt_idx` ON `RepositoryScan`(`repositoryId`, `createdAt`);
CREATE INDEX `RepositoryScan_jobId_idx` ON `RepositoryScan`(`jobId`);

ALTER TABLE `RepositoryScan`
  ADD CONSTRAINT `RepositoryScan_repositoryId_fkey` FOREIGN KEY (`repositoryId`) REFERENCES `GitHubRepositorySnapshot`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `RepositoryScan_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `RepositoryScanJob`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `RepositoryFinding`
  ADD COLUMN `source` VARCHAR(191) NOT NULL DEFAULT 'DETERMINISTIC',
  ADD COLUMN `confidence` VARCHAR(191) NOT NULL DEFAULT 'HIGH',
  ADD COLUMN `reviewStatus` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
  ADD COLUMN `reviewedAt` DATETIME(3) NULL,
  ADD COLUMN `reviewNote` TEXT NULL,
  ADD COLUMN `redactedExcerpt` TEXT NULL;
