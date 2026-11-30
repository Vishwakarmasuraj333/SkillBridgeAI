export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const deleteSchema = z.object({
  confirmEmail: z.string().trim().email("Please enter your email address to confirm deletion."),
});

export async function DELETE(req: Request) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Email confirmation is required." },
        { status: 400 }
      );
    }

    if (parsed.data.confirmEmail.toLowerCase() !== user.email.toLowerCase()) {
      return NextResponse.json(
        { error: "Entered email does not match your account email." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: user.id } });

    const cookieStore = await cookies();
    cookieStore.delete("token");

    return NextResponse.json({
      success: true,
      message: "Account and associated personal records deleted permanently.",
    });
  } catch (err) {
    console.error("Account deletion error:", err);
    return NextResponse.json({ error: "Unable to delete account." }, { status: 500 });
  }
}
