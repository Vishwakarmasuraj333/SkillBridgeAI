import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { runStructuredDocumentExtraction } from "./ai-extractor";
import { extractDocumentContent, extractDeterministicFields } from "./extractor";
import { assertValidDocumentTransition } from "./state-machine";
import { deletePrivateDocumentFile, readPrivateDocumentBuffer } from "./storage";
import { findDocumentForProcessingSafe } from "./db-file";
import type { SupportedDocumentType } from "./validator";

export async function processDocumentPipeline(params: {
  documentId: string;
  userId: string;
  idempotencyKey?: string;
}) {
  const { documentId, userId } = params;
  const doc = await findDocumentForProcessingSafe(prisma, documentId, userId);
  if (!doc) {
    throw new Error("DOCUMENT_NOT_FOUND");
  }

  const idemKey = (params.idempotencyKey || `${doc.sha256Hash.slice(0, 16)}-${doc.status}`).slice(0, 96);

  // Idempotent return if this exact key already succeeded or is active
  const existingJob = await prisma.documentProcessingJob.findUnique({
    where: {
      documentId_idempotencyKey: {
        documentId: doc.id,
        idempotencyKey: idemKey,
      },
    },
  });

  if (existingJob && (existingJob.status === "COMPLETED" || existingJob.status === "NEEDS_REVIEW" || existingJob.status === "EXTRACTING" || existingJob.status === "ANALYZING")) {
    const { fileData: _omitted, ...safeDoc } = doc;
    void _omitted;
    return { reusedJob: true, job: existingJob, document: safeDoc };
  }

  assertValidDocumentTransition(doc.status, "QUEUED");

  const job = existingJob
    ? await prisma.documentProcessingJob.update({
        where: { id: existingJob.id },
        data: { status: "QUEUED", errorCode: null, errorMessage: null, startedAt: new Date() },
      })
    : await prisma.documentProcessingJob.create({
        data: {
          documentId: doc.id,
          userId,
          idempotencyKey: idemKey,
          status: "QUEUED",
          startedAt: new Date(),
        },
      });

  await prisma.$transaction([
    prisma.documentRecord.update({
      where: { id: doc.id },
      data: { status: "EXTRACTING", errorCode: null, errorMessage: null },
    }),
    prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: { status: "EXTRACTING" },
    }),
  ]);

  let buffer: Buffer;
  try {
    buffer = await readPrivateDocumentBuffer(doc.storageKey, doc.fileData);
  } catch {
    await prisma.$transaction([
      prisma.documentRecord.update({
        where: { id: doc.id },
        data: {
          status: "FAILED",
          extractionOutcome: "CORRUPTED",
          errorCode: "STORAGE_READ_FAILED",
          errorMessage: "Stored document file could not be read from private storage.",
        },
      }),
      prisma.documentProcessingJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          completedAt: new Date(),
          errorCode: "STORAGE_READ_FAILED",
          errorMessage: "Stored document file could not be read from private storage.",
        },
      }),
    ]);
    throw new Error("STORAGE_READ_FAILED");
  }

  const extraction = await extractDocumentContent({
    buffer,
    fileName: doc.originalFileName,
    mimeType: doc.mimeType,
    detectedType: doc.detectedFileType as SupportedDocumentType,
    estimatedPageCount: doc.pageCount,
  });

  if (
    extraction.pages.length === 0 ||
    extraction.outcome === "EMPTY" ||
    extraction.outcome === "CORRUPTED" ||
    extraction.outcome === "PASSWORD_PROTECTED" ||
    (extraction.outcome === "AI_PROVIDER_FAILED" && extraction.fullText.length === 0)
  ) {
    await prisma.$transaction([
      prisma.documentRecord.update({
        where: { id: doc.id },
        data: {
          status: "FAILED",
          extractionMethod: extraction.method,
          extractionOutcome: extraction.outcome,
          pageCount: extraction.pageCount,
          extractedCharCount: extraction.fullText.length,
          errorCode: extraction.errorCode || extraction.outcome,
          errorMessage: extraction.errorMessage || "Document text extraction failed.",
        },
      }),
      prisma.documentProcessingJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          completedAt: new Date(),
          errorCode: extraction.errorCode || extraction.outcome,
          errorMessage: extraction.errorMessage || "Document text extraction failed.",
        },
      }),
    ]);

    const updatedDoc = await prisma.documentRecord.findUnique({ where: { id: doc.id } });
    const updatedJob = await prisma.documentProcessingJob.findUnique({ where: { id: job.id } });
    return { reusedJob: false, job: updatedJob, document: updatedDoc };
  }

  // Transition to ANALYZING
  await prisma.$transaction([
    prisma.documentRecord.update({
      where: { id: doc.id },
      data: {
        status: "ANALYZING",
        extractionMethod: extraction.method,
        extractionOutcome: extraction.outcome,
        pageCount: extraction.pageCount,
        extractedCharCount: extraction.fullText.length,
        rawTextPreview: extraction.fullText.slice(0, 600),
      },
    }),
    prisma.documentProcessingJob.update({
      where: { id: job.id },
      data: { status: "ANALYZING" },
    }),
  ]);

  const deterministicCandidates = extractDeterministicFields(extraction.pages);
  const aiResult = await runStructuredDocumentExtraction({
    pages: extraction.pages,
    deterministicCandidates,
    baseExtractionMethod: extraction.method,
  });

  const finalOutcome = aiResult.aiSucceeded
    ? extraction.outcome
    : deterministicCandidates.length > 0
    ? "PARTIALLY_READABLE"
    : "AI_PROVIDER_FAILED";

  const finalStatus =
    aiResult.mergedFields.length > 0 ? "NEEDS_REVIEW" : "FAILED";

  await prisma.$transaction(async (tx) => {
    const savedExtraction = await tx.documentExtractionResult.create({
      data: {
        documentId: doc.id,
        userId,
        schemaVersion: "1.0.0",
        documentType: aiResult.documentType,
        documentDate: aiResult.documentDate,
        expiryDate: aiResult.expiryDate,
        referenceNumber: aiResult.referenceNumber,
        summary: aiResult.summary,
        structuredData: aiResult.structuredData as unknown as Prisma.InputJsonValue,
        modelUsed: aiResult.modelUsed,
        provider: aiResult.provider,
      },
    });

    if (aiResult.mergedFields.length > 0) {
      await tx.documentExtractedField.createMany({
        data: aiResult.mergedFields.map((f) => ({
          documentId: doc.id,
          extractionId: savedExtraction.id,
          userId,
          fieldKey: f.fieldKey,
          extractedValue: f.extractedValue as Prisma.InputJsonValue,
          sourceDocumentId: doc.id,
          pageNumber: f.pageNumber,
          sourceSection: f.sourceSection,
          evidenceSnippet: f.evidenceSnippet,
          extractionMethod: f.extractionMethod,
          confidence: f.confidence,
          reviewStatus: "PENDING",
        })),
      });
    }

    await tx.documentRecord.update({
      where: { id: doc.id },
      data: {
        status: finalStatus,
        extractionOutcome: finalOutcome,
        errorCode: aiResult.aiSucceeded ? null : "PARTIAL_AI_UNAVAILABLE",
        errorMessage: aiResult.aiError ?? extraction.warning ?? null,
      },
    });

    await tx.documentProcessingJob.update({
      where: { id: job.id },
      data: {
        status: finalStatus,
        completedAt: new Date(),
        errorCode: aiResult.aiSucceeded ? null : "PARTIAL_AI_UNAVAILABLE",
        errorMessage: aiResult.aiError ?? null,
        metadata: {
          fieldsExtracted: aiResult.mergedFields.length,
          aiSucceeded: aiResult.aiSucceeded,
          outcome: finalOutcome,
        },
      },
    });

    await tx.activityLog.create({
      data: {
        userId,
        action: "DOCUMENT_PROCESSED",
        message: `Processed document (${doc.detectedFileType})`,
        details: `Extracted ${aiResult.mergedFields.length} structured fields with outcome ${finalOutcome}.`,
      },
    });
  });

  const finalDoc = await prisma.documentRecord.findUnique({
    where: { id: doc.id },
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
  const finalJob = await prisma.documentProcessingJob.findUnique({ where: { id: job.id } });
  return { reusedJob: false, job: finalJob, document: finalDoc };
}

export async function deleteDocumentSafely(documentId: string, userId: string): Promise<boolean> {
  const existing = await prisma.documentRecord.findFirst({
    where: { id: documentId, userId },
    select: { id: true, storageKey: true, detectedFileType: true },
  });
  if (!existing) return false;

  await prisma.$transaction(async (tx) => {
    await tx.documentRecord.delete({ where: { id: existing.id } });
    await tx.activityLog.create({
      data: {
        userId,
        action: "DOCUMENT_DELETED",
        message: `Deleted private ${existing.detectedFileType} document`,
        details: `Removed document record ${existing.id} and associated extracted fields.`,
      },
    });
  });

  await deletePrivateDocumentFile(existing.storageKey);
  return true;
}
