export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100).optional(),
  targetRole: z.string().trim().max(120).optional().nullable(),
  bio: z.string().trim().max(1000).optional().nullable(),
  themePreference: z.enum(["dark", "light"]).optional(),
  emailNotifications: z.boolean().optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const accounts = await prisma.account.findMany({
    where: { userId: user.id },
    select: { provider: true, createdAt: true },
  });
  return NextResponse.json({ user, linkedProviders: accounts.map((a) => a.provider) });
}

export async function PATCH(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile data." },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.targetRole !== undefined) updateData.targetRole = parsed.data.targetRole || null;
    if (parsed.data.bio !== undefined) updateData.bio = parsed.data.bio || null;
    if (parsed.data.themePreference !== undefined) {
      updateData.themePreference = parsed.data.themePreference;
    }
    if (parsed.data.emailNotifications !== undefined) {
      updateData.emailNotifications = parsed.data.emailNotifications;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No valid fields provided to update." }, { status: 400 });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        themePreference: true,
        emailNotifications: true,
        targetRole: true,
        bio: true,
        isPremium: true,
        premiumUntil: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "UPDATE_PROFILE",
        message: "Updated profile and workspace preferences",
        details: `Updated fields: ${Object.keys(updateData).join(", ")}`,
      },
    });

    return NextResponse.json({
      success: true,
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while updating profile." },
      { status: 500 }
    );
  }
}
