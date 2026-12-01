import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { SYSTEM_FORM_TEMPLATES, type FormFieldSchemaItem } from "./templates";

/**
 * Ensures built-in system form templates exist idempotently and returns all templates.
 */
export async function listAndEnsureFormTemplates() {
  for (const tpl of SYSTEM_FORM_TEMPLATES) {
    await prisma.formTemplate.upsert({
      where: { slug: tpl.slug },
      update: {
        name: tpl.name,
        version: tpl.version,
        description: tpl.description,
        category: tpl.category,
        fieldsSchema: tpl.fieldsSchema as unknown as Prisma.InputJsonValue,
      },
      create: {
        slug: tpl.slug,
        version: tpl.version,
        name: tpl.name,
        description: tpl.description,
        category: tpl.category,
        fieldsSchema: tpl.fieldsSchema as unknown as Prisma.InputJsonValue,
        isSystem: true,
      },
    });
  }

  return prisma.formTemplate.findMany({
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });
}

export function parseTemplateFieldsSchema(raw: unknown): FormFieldSchemaItem[] {
  if (!Array.isArray(raw)) return [];
  return raw as FormFieldSchemaItem[];
}
