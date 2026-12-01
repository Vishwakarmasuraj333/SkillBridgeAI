export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  mapSourcesToFormTemplate,
  validateFormFieldValue,
  type MappedFormFieldMeta,
} from "@/lib/documents/form-mapper";
import { parseTemplateFieldsSchema } from "@/lib/documents/template-repo";
import { loadUserDocumentFacts } from "../route";

const updateDraftSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  fieldValues: z.record(z.string(), z.unknown()).optional(),
  manuallyEditedKeys: z.array(z.string()).optional(),
  approvedKeys: z.array(z.string()).optional(),
  resetFieldKeys: z.array(z.string()).optional(),
  documentIds: z.array(z.string().min(1)).max(15).optional(),
  trustedDocumentId: z.string().min(1).nullable().optional(),
  remap: z.boolean().optional(),
});

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const draft = await prisma.formDraft.findFirst({
    where: { id, userId: user.id },
    include: { template: true },
  });

  if (!draft) {
    return NextResponse.json({ error: "Form draft not found." }, { status: 404 });
  }

  return NextResponse.json({ draft });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = updateDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid form draft update.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const draft = await prisma.formDraft.findFirst({
      where: { id, userId: user.id },
      include: { template: true },
    });

    if (!draft) {
      return NextResponse.json({ error: "Form draft not found." }, { status: 404 });
    }

    const fieldsSchema = parseTemplateFieldsSchema(draft.template.fieldsSchema);
    const currentValues = (draft.fieldValues as Record<string, unknown>) || {};
    const currentMeta = (draft.fieldMetadata as unknown as Record<string, Partial<MappedFormFieldMeta>>) || {};

    const nextValues: Record<string, unknown> = { ...currentValues };
    const nextMeta: Record<string, Partial<MappedFormFieldMeta>> = { ...currentMeta };

    const manualSet = new Set(parsed.data.manuallyEditedKeys ?? []);
    const approvedSet = new Set(parsed.data.approvedKeys ?? []);
    const resetSet = new Set(parsed.data.resetFieldKeys ?? []);

    if (parsed.data.fieldValues) {
      for (const field of fieldsSchema) {
        if (field.key in parsed.data.fieldValues) {
          const incoming = parsed.data.fieldValues[field.key];
          if (incoming !== currentValues[field.key]) {
            nextValues[field.key] = incoming;
            nextMeta[field.key] = {
              ...(nextMeta[field.key] || {}),
              manuallyEdited: true,
              approvalState: "EDITED",
            };
          }
        }
      }
    }

    for (const key of manualSet) {
      nextMeta[key] = {
        ...(nextMeta[key] || {}),
        manuallyEdited: true,
        approvalState: "EDITED",
      };
    }

    for (const key of approvedSet) {
      if (!nextMeta[key]?.manuallyEdited) {
        nextMeta[key] = {
          ...(nextMeta[key] || {}),
          approvalState: "APPROVED",
        };
      }
    }

    for (const key of resetSet) {
      const meta = nextMeta[key];
      if (meta) {
        nextMeta[key] = {
          ...meta,
          manuallyEdited: false,
          approvalState: meta.suggestedValue !== null && meta.suggestedValue !== undefined ? "SUGGESTED" : "MISSING",
        };
        nextValues[key] = meta.suggestedValue ?? null;
      }
    }

    const existingDocIds = Array.isArray(draft.sourceDocumentIds)
      ? (draft.sourceDocumentIds as string[])
      : [];
    const targetDocIds = parsed.data.documentIds ?? existingDocIds;

    let finalValues = nextValues;
    let finalMeta: Record<string, MappedFormFieldMeta | Partial<MappedFormFieldMeta>> = nextMeta;
    let validationErrors: Record<string, string> = {};
    let missingRequiredFields: string[] = [];
    let conflictsDetected = 0;

    if (parsed.data.remap || parsed.data.documentIds !== undefined || parsed.data.trustedDocumentId !== undefined) {
      const { verifiedDocumentIds, sourceFacts } = await loadUserDocumentFacts(user.id, targetDocIds);
      if (
        parsed.data.documentIds &&
        verifiedDocumentIds.length !== new Set(parsed.data.documentIds).size
      ) {
        return NextResponse.json(
          { error: "One or more selected documents were not found." },
          { status: 404 }
        );
      }

      const remapped = mapSourcesToFormTemplate({
        fieldsSchema,
        sourceFacts,
        existingValues: nextValues,
        existingMetadata: nextMeta,
        trustedDocumentId: parsed.data.trustedDocumentId ?? null,
      });

      finalValues = remapped.fieldValues;
      finalMeta = remapped.fieldMetadata;
      validationErrors = remapped.validationErrors;
      missingRequiredFields = remapped.missingRequiredFields;
      conflictsDetected = remapped.conflictsDetected;
    } else {
      for (const field of fieldsSchema) {
        const val = finalValues[field.key] ?? null;
        const err = validateFormFieldValue(field, val);
        const existingFieldMeta = (finalMeta[field.key] || {}) as Partial<MappedFormFieldMeta>;
        if (err) {
          validationErrors[field.key] = err;
          if (
            field.required &&
            (val === null || val === undefined || (typeof val === "string" && !val.trim()))
          ) {
            missingRequiredFields.push(field.key);
          }
        }
        if ((existingFieldMeta.conflicts?.length ?? 0) > 0) {
          conflictsDetected++;
        }
        finalMeta[field.key] = {
          ...existingFieldMeta,
          fieldKey: field.key,
          label: field.label,
          type: field.type,
          required: field.required,
          validationError: err,
        };
      }
    }

    const isValid =
      missingRequiredFields.length === 0 && Object.keys(validationErrors).length === 0;

    const updated = await prisma.formDraft.update({
      where: { id: draft.id },
      data: {
        title: parsed.data.title?.trim() || draft.title,
        sourceDocumentIds: targetDocIds as Prisma.InputJsonValue,
        fieldValues: finalValues as Prisma.InputJsonValue,
        fieldMetadata: finalMeta as unknown as Prisma.InputJsonValue,
        status: isValid ? "VALIDATED" : "DRAFT",
        lastValidatedAt: isValid ? new Date() : draft.lastValidatedAt,
      },
      include: { template: true },
    });

    return NextResponse.json({
      draft: updated,
      mappingSummary: {
        missingRequiredFields,
        validationErrors,
        conflictsDetected,
      },
    });
  } catch (err) {
    console.error("Update form draft API error:", err);
    return NextResponse.json({ error: "Failed to save form draft." }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await prisma.formDraft.deleteMany({
    where: { id, userId: user.id },
  });

  if (result.count === 0) {
    return NextResponse.json({ error: "Form draft not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
