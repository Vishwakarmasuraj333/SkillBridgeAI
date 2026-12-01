export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashPassword, sanitizeRedirectPath, signToken } from "@/lib/auth";
import {
  exchangeAndVerifyGoogleCode,
  isGoogleOAuthConfigured,
} from "@/lib/oauth/google";
import { logError, logWarn } from "@/lib/logger";

export async function GET(req: Request) {
  const reqUrl = new URL(req.url);
  const reqHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || reqUrl.host;
  const reqProto = (req.headers.get("x-forwarded-proto") || reqUrl.protocol.replace(":", ""))
    .split(",")[0]
    .trim();
  const requestOrigin = `${reqProto}://${reqHost}`;

  const loginErrorUrl = (code: string) => {
    const u = new URL("/login", requestOrigin);
    u.searchParams.set("oauth_error", code);
    return NextResponse.redirect(u);
  };

  if (!isGoogleOAuthConfigured()) {
    return loginErrorUrl("google_unconfigured");
  }

  const code = reqUrl.searchParams.get("code");
  const state = reqUrl.searchParams.get("state");
  const oauthError = reqUrl.searchParams.get("error");

  if (oauthError) {
    return loginErrorUrl("google_cancelled");
  }
  if (!code || !state) {
    return loginErrorUrl("google_invalid_callback");
  }

  const cookieStore = await cookies();
  const storedState = cookieStore.get("oauth_google_state")?.value;
  const codeVerifier = cookieStore.get("oauth_google_verifier")?.value;
  const redirectDest = sanitizeRedirectPath(
    cookieStore.get("oauth_google_redirect")?.value,
    "/dashboard"
  );

  const clearOAuthCookies = (res: NextResponse) => {
    res.cookies.delete("oauth_google_state");
    res.cookies.delete("oauth_google_verifier");
    res.cookies.delete("oauth_google_redirect");
    res.headers.set("Cache-Control", "no-store");
    return res;
  };

  if (!storedState || !codeVerifier || storedState !== state) {
    logWarn("google_oauth_state_mismatch");
    return clearOAuthCookies(loginErrorUrl("google_state_mismatch"));
  }

  try {
    const identity = await exchangeAndVerifyGoogleCode({ code, codeVerifier });

    if (!identity.emailVerified) {
      return clearOAuthCookies(loginErrorUrl("google_unverified_email"));
    }

    const safeAvatarUrl = identity.picture ? identity.picture.slice(0, 190) : null;

    // 1. Check existing linked Google account by verified providerAccountId
    const linkedAccount = await prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: "google",
          providerAccountId: identity.sub,
        },
      },
      include: { user: true },
    });

    let user = linkedAccount?.user ?? null;

    // 2. If not linked yet, safely link by verified email or create new user
    if (!user) {
      const existingByEmail = await prisma.user.findUnique({
        where: { email: identity.email },
      });

      if (existingByEmail) {
        user = existingByEmail;
        await prisma.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: "google",
              providerAccountId: identity.sub,
            },
          },
          update: { userId: user.id },
          create: {
            userId: user.id,
            provider: "google",
            providerAccountId: identity.sub,
            scope: "openid email profile",
          },
        });
        if (!user.emailVerifiedAt || (!user.avatarUrl && safeAvatarUrl)) {
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
              avatarUrl: user.avatarUrl ?? safeAvatarUrl,
            },
          });
        }
      } else {
        // Generate unusable random password hash for OAuth-only account
        const randomPassword = await hashPassword(crypto.randomBytes(32).toString("hex"));
        user = await prisma.user.create({
          data: {
            email: identity.email,
            name: identity.name,
            password: randomPassword,
            avatarUrl: safeAvatarUrl,
            emailVerifiedAt: new Date(),
            accounts: {
              create: {
                provider: "google",
                providerAccountId: identity.sub,
                scope: "openid email profile",
              },
            },
          },
        });
        try {
          await prisma.notification.create({
            data: {
              userId: user.id,
              title: "Welcome to SkillBridge AI 2.0",
              message: "Start by uploading a resume or analyzing a GitHub repository.",
              type: "SUCCESS",
              link: "/dashboard/resume-upload",
            },
          });
        } catch (notifErr) {
          logWarn("google_oauth_welcome_notification_failed", { error: String(notifErr) });
        }
      }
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
          action: "OAUTH_LOGIN",
          message: "Signed in via Google OAuth",
          details: "Authenticated using verified Google OpenID Connect identity.",
        },
      });
    } catch (logErr) {
      logWarn("google_oauth_activity_log_failed", { userId: user.id, error: String(logErr) });
    }

    const isHttps = reqProto === "https";
    const destinationUrl = new URL(redirectDest, requestOrigin);
    const response = clearOAuthCookies(NextResponse.redirect(destinationUrl));

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    logError("google_oauth_callback_error", err);
    return clearOAuthCookies(loginErrorUrl("google_auth_failed"));
  }
}
