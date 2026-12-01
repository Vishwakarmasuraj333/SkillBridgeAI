export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listAndEnsureFormTemplates } from "@/lib/documents/template-repo";

const fieldSchemaItem = z.object({
  key: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_]+$/),
  label: z.string().min(1).max(120),
  type: z.enum(["text", "textarea", "email", "phone", "url", "date", "number", "list"]),
  required: z.boolean(),
  compatibleKeys: z.array(z.string().min(1).max(64)).min(1).max(12),
  placeholder: z.string().max(180).optional(),
  helpText: z.string().max(300).optional(),
});

const createTemplateSchema = z.object({
  slug: z.string().min(3).max(64).regex(/^[a-z0-9-]+$/),
  name: z.string().min(2).max(120),
  description: z.string().max(500).optional(),
  category: z.enum([
    "RESUME_PROFILE",
    "JOB_APPLICATION",
    "EDUCATION",
    "EMPLOYMENT_HISTORY",
    "CUSTOM",
  ]),
  fieldsSchema: z.array(fieldSchemaItem).min(1).max(40),
});

export async function GET(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const templates = await listAndEnsureFormTemplates();
    return NextResponse.json({ templates });
  } catch (err) {
    console.error("List form templates API error:", err);
    return NextResponse.json({ error: "Failed to load form templates." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only administrators can create shared system form templates." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid template schema.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.formTemplate.findUnique({
      where: { slug: parsed.data.slug },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A template with this slug already exists." },
        { status: 409 }
      );
    }

    const created = await prisma.formTemplate.create({
      data: {
        slug: parsed.data.slug,
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        category: parsed.data.category,
        fieldsSchema: parsed.data.fieldsSchema as unknown as Prisma.InputJsonValue,
        isSystem: false,
        createdById: user.id,
      },
    });

    return NextResponse.json({ template: created }, { status: 201 });
  } catch (err) {
    console.error("Create form template API error:", err);
    return NextResponse.json({ error: "Failed to create template." }, { status: 500 });
  }
}
