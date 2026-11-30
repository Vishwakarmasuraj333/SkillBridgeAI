export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const feedbackSchema = z.object({
  rating: z.enum(["UP", "DOWN"]),
  feedbackText: z.string().trim().max(1000).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: messageId } = await params;
  const message = await prisma.chatMessage.findFirst({
    where: { id: messageId, userId: user.id, role: "assistant" },
  });

  if (!message) {
    return NextResponse.json({ error: "Message not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid feedback payload." }, { status: 400 });
  }

  const feedback = await prisma.chatFeedback.upsert({
    where: {
      messageId_userId: {
        messageId,
        userId: user.id,
      },
    },
    update: {
      rating: parsed.data.rating,
      feedbackText: parsed.data.feedbackText || null,
    },
    create: {
      messageId,
      userId: user.id,
      rating: parsed.data.rating,
      feedbackText: parsed.data.feedbackText || null,
    },
  });

  return NextResponse.json({ success: true, feedback });
}
