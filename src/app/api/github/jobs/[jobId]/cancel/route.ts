export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { jobId } = await params;
  const existing = await prisma.repositoryScanJob.findFirst({
    where: { id: jobId, userId: user.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "Scan job not found." }, { status: 404 });
  }

  const updated = await prisma.repositoryScanJob.update({
    where: { id: jobId },
    data: {
      cancelRequested: true,
      ...(existing.status === "QUEUED" ? { status: "CANCELLED", completedAt: new Date() } : {}),
    },
  });

  return NextResponse.json({ success: true, job: updated });
}
