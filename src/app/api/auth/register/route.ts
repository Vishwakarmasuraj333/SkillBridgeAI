export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword, signToken } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logError, logWarn } from "@/lib/logger";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters long.").max(100),
  email: z.string().trim().email("Please provide a valid email address.").max(190),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(128, "Password must be 128 characters or fewer."),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`register:ip:${ip}`, 10, 60 * 60 * 1000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body in request." }, { status: 400 });
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details." },
        { status: 400 }
      );
    }

    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "Database connection URL is not configured." },
        { status: 503 }
      );
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        password: passwordHash,
        name: parsed.data.name,
      },
    });

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    try {
      await prisma.activityLog.create({
        data: {
          userId: user.id,
          action: "REGISTER",
          message: "Created SkillBridge AI account",
          details: "User registered account.",
        },
      });
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: "Welcome to SkillBridge AI 2.0",
          message: "Start by uploading a resume or analyzing a GitHub repository.",
          type: "SUCCESS",
          link: "/dashboard/resume-upload",
        },
      });
    } catch (logErr) {
      logWarn("register_post_create_log_failed", { userId: user.id, error: String(logErr) });
    }

    const reqUrl = new URL(req.url);
    const isHttps =
      reqUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          themePreference: user.themePreference,
        },
        message: "Registration successful",
      },
      { status: 201 }
    );

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    logError("register_unexpected_error", error);
    return NextResponse.json(
      { error: "Unable to register account. Verify database connectivity and try again." },
      { status: 500 }
    );
  }
}
