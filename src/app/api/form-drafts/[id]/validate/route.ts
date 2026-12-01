export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { validateFormFieldValue, type MappedFormFieldMeta } from "@/lib/documents/form-mapper";
import { parseTemplateFieldsSchema } from "@/lib/documents/template-repo";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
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

    const fieldsSchema = parseTemplateFieldsSchema(draft.template.fieldsSchema);
    const fieldValues = (draft.fieldValues as Record<string, unknown>) || {};
    const fieldMetadata =
      (draft.fieldMetadata as unknown as Record<string, MappedFormFieldMeta>) || {};

    const validationErrors: Record<string, string> = {};
    const missingRequiredFields: string[] = [];
    const updatedMetadata: Record<string, MappedFormFieldMeta> = { ...fieldMetadata };

    for (const field of fieldsSchema) {
      const val = fieldValues[field.key] ?? null;
      const err = validateFormFieldValue(field, val);
      if (err) {
        validationErrors[field.key] = err;
        if (
          field.required &&
          (val === null ||
            val === undefined ||
            (typeof val === "string" && val.trim().length === 0) ||
            (Array.isArray(val) && val.length === 0))
        ) {
          missingRequiredFields.push(field.key);
        }
      }
      if (updatedMetadata[field.key]) {
        updatedMetadata[field.key] = {
          ...updatedMetadata[field.key],
          validationError: err,
        };
      }
    }

    const isValid =
      missingRequiredFields.length === 0 && Object.keys(validationErrors).length === 0;

    const updated = await prisma.formDraft.update({
      where: { id: draft.id },
      data: {
        status: isValid ? "VALIDATED" : "DRAFT",
        fieldMetadata: updatedMetadata as unknown as Prisma.InputJsonValue,
        lastValidatedAt: new Date(),
      },
      include: { template: true },
    });

    return NextResponse.json({
      valid: isValid,
      status: updated.status,
      missingRequiredFields,
      validationErrors,
      draft: updated,
    });
  } catch (err) {
    console.error("Validate form draft API error:", err);
    return NextResponse.json({ error: "Failed to validate form draft." }, { status: 500 });
  }
}
