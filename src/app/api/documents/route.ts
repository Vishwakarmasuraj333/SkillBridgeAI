export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { processDocumentPipeline } from "@/lib/documents/processor";
import {
  computeBufferSha256,
  createRandomizedStorageKey,
  getDocumentLimits,
  savePrivateDocumentBuffer,
} from "@/lib/documents/storage";
import { validateUploadedDocument } from "@/lib/documents/validator";
import {
  ensureDocumentFileDataColumn,
  isPrismaMissingColumnError,
} from "@/lib/documents/db-file";

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const pageSize = Math.min(50, Math.max(1, Number(searchParams.get("pageSize") || 12)));
    const status = searchParams.get("status")?.trim().toUpperCase();

    const where = {
      userId: user.id,
      ...(status && status !== "ALL" ? { status } : {}),
    };

    const [documents, total, storageAgg] = await Promise.all([
      prisma.documentRecord.findMany({
        where,
        select: {
          id: true,
          originalFileName: true,
          mimeType: true,
          detectedFileType: true,
          sizeBytes: true,
          status: true,
          extractionMethod: true,
          extractionOutcome: true,
          pageCount: true,
          extractedCharCount: true,
          retentionExpiresAt: true,
          errorCode: true,
          errorMessage: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { fields: true, jobs: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.documentRecord.count({ where }),
      prisma.documentRecord.aggregate({
        where: { userId: user.id },
        _sum: { sizeBytes: true },
      }),
    ]);

    const limits = getDocumentLimits();

    return NextResponse.json({
      documents,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      quota: {
        usedBytes: storageAgg._sum.sizeBytes ?? 0,
        maxUserQuotaBytes: limits.maxUserQuotaBytes,
        maxQuotaBytes: limits.maxUserQuotaBytes,
        maxFileBytes: limits.maxFileBytes,
        retentionDays: limits.retentionDays,
      },
    });
  } catch (err) {
    console.error("List documents error:", err);
    return NextResponse.json({ error: "Unable to list uploaded documents." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = checkRateLimit(`doc-upload:${user.id}`, 30, 60 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Document upload rate limit reached. Please retry later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const url = new URL(req.url);
    const autoProcess = url.searchParams.get("process") === "true";

    const formData = await req.formData();
    const rawEntries = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((item): item is File => item instanceof File && item.size >= 0);

    if (rawEntries.length === 0) {
      return NextResponse.json(
        { error: "No document file provided. Select at least one supported file." },
        { status: 400 }
      );
    }

    if (rawEntries.length > 5) {
      return NextResponse.json(
        { error: "Upload up to 5 documents per request." },
        { status: 400 }
      );
    }

    const limits = getDocumentLimits();
    const storageAgg = await prisma.documentRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    });
    let currentUsageBytes = storageAgg._sum.sizeBytes ?? 0;

    const uploadedResults: Array<{
      document: Record<string, unknown>;
      deduplicated: boolean;
    }> = [];
    const errors: Array<{ fileName: string; code: string; error: string }> = [];

    for (const file of rawEntries) {
      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const validation = validateUploadedDocument({
        buffer,
        fileName: file.name,
        declaredMimeType: file.type,
      });

      if (!validation.ok) {
        errors.push({
          fileName: file.name,
          code: validation.code,
          error: validation.message,
        });
        continue;
      }

      const sha256Hash = computeBufferSha256(buffer);

      // Idempotency: return existing valid document for identical SHA-256 belonging to this user
      const existing = await prisma.documentRecord.findFirst({
        where: {
          userId: user.id,
          sha256Hash,
          status: { not: "FAILED" },
        },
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

      if (existing) {
        uploadedResults.push({ document: existing, deduplicated: true });
        continue;
      }

      if (currentUsageBytes + buffer.length > limits.maxUserQuotaBytes) {
        errors.push({
          fileName: file.name,
          code: "QUOTA_EXCEEDED",
          error: `Per-user document storage quota (${Math.round(
            limits.maxUserQuotaBytes / (1024 * 1024)
          )} MB) would be exceeded. Delete unused documents first.`,
        });
        continue;
      }

      const storageKey = createRandomizedStorageKey(validation.extension);
      try {
        await savePrivateDocumentBuffer(storageKey, buffer);
      } catch (diskErr) {
        console.warn("Primary & tmp disk document write failed; continuing with DB storage:", diskErr);
      }
      currentUsageBytes += buffer.length;

      const retentionExpiresAt = new Date();
      retentionExpiresAt.setUTCDate(retentionExpiresAt.getUTCDate() + limits.retentionDays);

      const createDocRecord = async (includeFileData: boolean) =>
        prisma.$transaction(async (tx) => {
          const doc = await tx.documentRecord.create({
            data: {
              userId: user.id,
              originalFileName: file.name.slice(0, 180),
              mimeType: validation.canonicalMimeType,
              detectedFileType: validation.detectedType,
              sizeBytes: buffer.length,
              sha256Hash,
              storageKey,
              ...(includeFileData ? { fileData: Uint8Array.from(buffer) } : {}),
              status: "UPLOADED",
              pageCount: validation.estimatedPageCount,
              retentionExpiresAt,
            },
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

          await tx.activityLog.create({
            data: {
              userId: user.id,
              action: "DOCUMENT_UPLOADED",
              message: `Uploaded private ${validation.detectedType} document`,
              details: `Stored document ${doc.id} (${buffer.length} bytes).`,
            },
          });

          return doc;
        });

      let createdDoc;
      try {
        createdDoc = await createDocRecord(true);
      } catch (createErr) {
        if (!isPrismaMissingColumnError(createErr)) {
          throw createErr;
        }
        const altered = await ensureDocumentFileDataColumn(prisma);
        createdDoc = await createDocRecord(altered);
      }

      if (autoProcess) {
        try {
          const proc = await processDocumentPipeline({
            documentId: createdDoc.id,
            userId: user.id,
            idempotencyKey: `initial-${sha256Hash.slice(0, 16)}`,
          });
          uploadedResults.push({
            document: (proc.document ?? createdDoc) as Record<string, unknown>,
            deduplicated: false,
          });
          continue;
        } catch {
          // Leave document record persisted with error status updated by processor
        }
      }

      uploadedResults.push({ document: createdDoc, deduplicated: false });
    }

    if (uploadedResults.length === 0 && errors.length > 0) {
      return NextResponse.json(
        { error: errors[0].error, code: errors[0].code, errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        documents: uploadedResults.map((r) => r.document),
        deduplicatedCount: uploadedResults.filter((r) => r.deduplicated).length,
        errors,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Upload document API error:", err);
    const errCode = (err as { code?: string })?.code;
    return NextResponse.json(
      {
        error: errCode
          ? `Unable to upload document securely (${errCode}).`
          : "Unable to upload document securely.",
      },
      { status: 500 }
    );
  }
}
