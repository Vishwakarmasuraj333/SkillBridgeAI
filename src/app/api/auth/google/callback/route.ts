export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import crypto from "crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashPassword, sanitizeRedirectPath, signToken } from "@/lib/auth";
import {
  getPublicRequestOrigin,
  isSecureCookieRequest,
} from "@/lib/security/http-utils";
import {
  exchangeAndVerifyGoogleCode,
  isGoogleOAuthConfigured,
} from "@/lib/oauth/google";
import { logError, logWarn } from "@/lib/logger";

export async function GET(req: Request) {
  const reqUrl = new URL(req.url);
  const requestOrigin = getPublicRequestOrigin(req);
  const clearOAuthCookies = (res: NextResponse) => {
    res.cookies.delete("oauth_google_state");
    res.cookies.delete("oauth_google_verifier");
    res.cookies.delete("oauth_google_redirect");
    return res;
  };
  const loginErrorUrl = (code: string) => {
    const u = new URL("/login", requestOrigin);
    u.searchParams.set("oauth_error", code);
    return clearOAuthCookies(NextResponse.redirect(u));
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

  // Clear one-time OAuth cookies immediately
  cookieStore.delete("oauth_google_state");
  cookieStore.delete("oauth_google_verifier");
  cookieStore.delete("oauth_google_redirect");

  if (!storedState || !codeVerifier || storedState !== state) {
    logWarn("google_oauth_state_mismatch");
    return loginErrorUrl("google_state_mismatch");
  }

  try {
    const identity = await exchangeAndVerifyGoogleCode({ code, codeVerifier });

    if (!identity.emailVerified) {
      return loginErrorUrl("google_unverified_email");
    }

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
        await prisma.account.create({
          data: {
            userId: user.id,
            provider: "google",
            providerAccountId: identity.sub,
            scope: "openid email profile",
          },
        });
        if (!user.emailVerifiedAt || !user.avatarUrl) {
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
              avatarUrl: user.avatarUrl ?? identity.picture ?? null,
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
            avatarUrl: identity.picture ?? null,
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
      }
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "OAUTH_LOGIN",
        message: "Signed in via Google OAuth",
        details: "Authenticated using verified Google OpenID Connect identity.",
      },
    });

    const response = clearOAuthCookies(
      NextResponse.redirect(new URL(redirectDest, requestOrigin))
    );
    response.cookies.set("token", token, {
      httpOnly: true,
      secure: isSecureCookieRequest(req),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    logError("google_oauth_callback_error", err);
    return loginErrorUrl("google_auth_failed");
  }
}
