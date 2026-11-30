export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logError, logInfo } from "@/lib/logger";

const forgotSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`forgot:ip:${ip}`, 10, 60 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many reset requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Valid email is required." },
        { status: 400 }
      );
    }

    const smtpConfigured = !!(
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
    );

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
      const resetPath = `/reset-password?token=${rawToken}`;

      if (!smtpConfigured) {
        logInfo("password_reset_token_created_unconfigured_smtp", {
          userId: user.id,
          expiresAt: expiresAt.toISOString(),
        });
        return NextResponse.json({
          success: true,
          emailDeliveryConfigured: false,
          message:
            "Reset token created, but SMTP email delivery is not configured on this server.",
          ...(process.env.NODE_ENV !== "production"
            ? { devResetUrl: `${appUrl}${resetPath}` }
            : {}),
        });
      }

      logInfo("password_reset_token_issued", { userId: user.id });
    }

    return NextResponse.json({
      success: true,
      emailDeliveryConfigured: smtpConfigured,
      message: smtpConfigured
        ? "If an account exists for that email, a password reset link has been sent."
        : "Email delivery (SMTP) is not configured on this server. Contact the administrator or configure SMTP_* environment variables.",
    });
  } catch (err) {
    logError("forgot_password_error", err);
    return NextResponse.json(
      { error: "Unable to process password reset request." },
      { status: 500 }
    );
  }
}
