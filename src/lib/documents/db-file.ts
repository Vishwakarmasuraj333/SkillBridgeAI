import type { prisma as DbClient } from "@/lib/db";

type PrismaDb = typeof DbClient;

let ensureColumnPromise: Promise<boolean> | null = null;

export function isPrismaMissingColumnError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  const message = err instanceof Error ? err.message : String(err);
  return (
    code === "P2022" ||
    message.includes("does not exist in the current database") ||
    message.includes("Unknown column 'fileData'")
  );
}

/**
 * Self-heals DocumentRecord.fileData in databases where `prisma db push`
 * has not been run yet (e.g. separate production serverless database).
 */
export async function ensureDocumentFileDataColumn(prisma: PrismaDb): Promise<boolean> {
  if (!ensureColumnPromise) {
    ensureColumnPromise = (async () => {
      try {
        await prisma.$executeRawUnsafe(
          "ALTER TABLE `DocumentRecord` ADD COLUMN `fileData` LONGBLOB NULL"
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("Duplicate column name") || msg.includes("1060")) {
          return true;
        }
        return false;
      }
    })();
  }
  return ensureColumnPromise;
}

export async function findDocumentForProcessingSafe(
  prisma: PrismaDb,
  documentId: string,
  userId: string
) {
  try {
    return await prisma.documentRecord.findFirst({
      where: { id: documentId, userId },
    });
  } catch (err) {
    if (!isPrismaMissingColumnError(err)) {
      throw err;
    }
    const row = await prisma.documentRecord.findFirst({
      where: { id: documentId, userId },
      select: {
        id: true,
        userId: true,
        originalFileName: true,
        mimeType: true,
        detectedFileType: true,
        sizeBytes: true,
        sha256Hash: true,
        storageKey: true,
        status: true,
        extractionMethod: true,
        extractionOutcome: true,
        pageCount: true,
        extractedCharCount: true,
        rawTextPreview: true,
        retentionExpiresAt: true,
        errorCode: true,
        errorMessage: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return row ? { ...row, fileData: null } : null;
  }
}

export async function findDocumentForFileReadSafe(
  prisma: PrismaDb,
  documentId: string,
  userId: string
) {
  try {
    return await prisma.documentRecord.findFirst({
      where: { id: documentId, userId },
      select: {
        storageKey: true,
        fileData: true,
        mimeType: true,
        originalFileName: true,
      },
    });
  } catch (err) {
    if (!isPrismaMissingColumnError(err)) {
      throw err;
    }
    const row = await prisma.documentRecord.findFirst({
      where: { id: documentId, userId },
      select: {
        storageKey: true,
        mimeType: true,
        originalFileName: true,
      },
    });
    return row ? { ...row, fileData: null } : null;
  }
}
