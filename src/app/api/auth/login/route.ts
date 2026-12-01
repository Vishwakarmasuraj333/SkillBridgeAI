export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { comparePassword, signToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logError, logWarn } from "@/lib/logger";

const loginSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body in request." }, { status: 400 });
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Email and password are required." },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const emailLimit = checkRateLimit(`login:email:${normalizedEmail}`, 10, 15 * 60 * 1000);
    if (!emailLimit.allowed) {
      logWarn("auth_login_rate_limited", { email: normalizedEmail });
      return NextResponse.json(
        { error: "Too many failed login attempts for this account. Please wait before retrying." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "Database connection URL is not configured." },
        { status: 503 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const isPasswordValid = await comparePassword(parsed.data.password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    try {
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "LOGIN",
          message: "Signed in with email and password",
          details: "User logged in.",
        },
      });
    } catch (logErr) {
      logWarn("login_activity_log_failed", { userId: user.id, error: String(logErr) });
    }

    const reqUrl = new URL(req.url);
    const isHttps =
      reqUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        themePreference: user.themePreference,
      },
      message: "Login successful",
    });

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    logError("login_unexpected_error", error);
    return NextResponse.json(
      { error: "Unable to complete sign in. Verify database connectivity and configuration." },
      { status: 500 }
    );
  }
}
