export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const scan = await prisma.repositoryScan.findFirst({
    where: { id, userId: user.id },
    include: {
      findings: {
        orderBy: [{ severity: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!scan) {
    return NextResponse.json({ error: "Repository scan not found." }, { status: 404 });
  }

  return NextResponse.json({ scan });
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
  const existing = await prisma.repositoryScan.findFirst({
    where: { id, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Repository scan not found." }, { status: 404 });
  }

  await prisma.repositoryScan.delete({ where: { id } });

  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: "DELETE_GITHUB_SCAN",
      message: `Deleted GitHub scan for ${existing.owner}/${existing.repo}`,
    },
  });

  return NextResponse.json({ success: true, deletedId: id });
}
