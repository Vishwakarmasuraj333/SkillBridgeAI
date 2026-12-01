-- CreateTable
CREATE TABLE `DocumentRecord` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `originalFileName` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `detectedFileType` VARCHAR(191) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `sha256Hash` VARCHAR(191) NOT NULL,
    `storageKey` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'UPLOADED',
    `extractionMethod` VARCHAR(191) NULL,
    `extractionOutcome` VARCHAR(191) NULL,
    `pageCount` INTEGER NULL,
    `extractedCharCount` INTEGER NOT NULL DEFAULT 0,
    `rawTextPreview` TEXT NULL,
    `retentionExpiresAt` DATETIME(3) NULL,
    `errorCode` VARCHAR(191) NULL,
    `errorMessage` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `DocumentRecord_storageKey_key`(`storageKey`),
    INDEX `DocumentRecord_userId_status_createdAt_idx`(`userId`, `status`, `createdAt`),
    INDEX `DocumentRecord_userId_sha256Hash_idx`(`userId`, `sha256Hash`),
    INDEX `DocumentRecord_retentionExpiresAt_idx`(`retentionExpiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentProcessingJob` (
    `id` VARCHAR(191) NOT NULL,
    `documentId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `idempotencyKey` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'QUEUED',
    `startedAt` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `errorCode` VARCHAR(191) NULL,
    `errorMessage` TEXT NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `DocumentProcessingJob_documentId_idempotencyKey_key`(`documentId`, `idempotencyKey`),
    INDEX `DocumentProcessingJob_documentId_createdAt_idx`(`documentId`, `createdAt`),
    INDEX `DocumentProcessingJob_userId_status_idx`(`userId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentExtractionResult` (
    `id` VARCHAR(191) NOT NULL,
    `documentId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `schemaVersion` VARCHAR(191) NOT NULL DEFAULT '1.0.0',
    `documentType` VARCHAR(191) NULL,
    `documentDate` VARCHAR(191) NULL,
    `expiryDate` VARCHAR(191) NULL,
    `referenceNumber` VARCHAR(191) NULL,
    `summary` TEXT NULL,
    `structuredData` JSON NOT NULL,
    `modelUsed` VARCHAR(191) NULL,
    `provider` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `DocumentExtractionResult_documentId_createdAt_idx`(`documentId`, `createdAt`),
    INDEX `DocumentExtractionResult_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentExtractedField` (
    `id` VARCHAR(191) NOT NULL,
    `documentId` VARCHAR(191) NOT NULL,
    `extractionId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `fieldKey` VARCHAR(191) NOT NULL,
    `extractedValue` JSON NULL,
    `editedValue` JSON NULL,
    `sourceDocumentId` VARCHAR(191) NOT NULL,
    `pageNumber` INTEGER NULL,
    `sourceSection` VARCHAR(191) NULL,
    `evidenceSnippet` TEXT NULL,
    `extractionMethod` VARCHAR(191) NOT NULL DEFAULT 'ai-structured',
    `confidence` DOUBLE NULL,
    `reviewStatus` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `DocumentExtractedField_documentId_fieldKey_idx`(`documentId`, `fieldKey`),
    INDEX `DocumentExtractedField_extractionId_idx`(`extractionId`),
    INDEX `DocumentExtractedField_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FormTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `version` VARCHAR(191) NOT NULL DEFAULT '1.0.0',
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `category` VARCHAR(191) NOT NULL,
    `fieldsSchema` JSON NOT NULL,
    `isSystem` BOOLEAN NOT NULL DEFAULT true,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `FormTemplate_slug_key`(`slug`),
    INDEX `FormTemplate_category_isSystem_idx`(`category`, `isSystem`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FormDraft` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `templateId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `sourceDocumentIds` JSON NOT NULL,
    `fieldValues` JSON NOT NULL,
    `fieldMetadata` JSON NOT NULL,
    `lastValidatedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FormDraft_userId_updatedAt_idx`(`userId`, `updatedAt`),
    INDEX `FormDraft_templateId_idx`(`templateId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `DocumentRecord` ADD CONSTRAINT `DocumentRecord_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentProcessingJob` ADD CONSTRAINT `DocumentProcessingJob_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `DocumentRecord`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentProcessingJob` ADD CONSTRAINT `DocumentProcessingJob_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentExtractionResult` ADD CONSTRAINT `DocumentExtractionResult_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `DocumentRecord`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentExtractionResult` ADD CONSTRAINT `DocumentExtractionResult_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentExtractedField` ADD CONSTRAINT `DocumentExtractedField_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `DocumentRecord`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentExtractedField` ADD CONSTRAINT `DocumentExtractedField_extractionId_fkey` FOREIGN KEY (`extractionId`) REFERENCES `DocumentExtractionResult`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentExtractedField` ADD CONSTRAINT `DocumentExtractedField_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FormDraft` ADD CONSTRAINT `FormDraft_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FormDraft` ADD CONSTRAINT `FormDraft_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `FormTemplate`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
