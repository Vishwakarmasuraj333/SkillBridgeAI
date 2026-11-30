import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "./db";
import { parseCookieHeader, sanitizeRedirectPath } from "./security/http-utils";

export { parseCookieHeader, sanitizeRedirectPath };

const globalForAuth = globalThis as unknown as {
  __ephemeralDevJwtSecret?: string;
  __warnedMissingJwtSecret?: boolean;
};

function getJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be configured with at least 16 characters in production.");
  }

  if (!globalForAuth.__ephemeralDevJwtSecret) {
    globalForAuth.__ephemeralDevJwtSecret = crypto.randomBytes(32).toString("hex");
  }
  if (!globalForAuth.__warnedMissingJwtSecret) {
    globalForAuth.__warnedMissingJwtSecret = true;
    console.warn(
      "[AUTH_DEV_WARNING] JWT_SECRET is not set or too short. Using an ephemeral development-only secret; sessions will reset on server restart."
    );
  }
  return globalForAuth.__ephemeralDevJwtSecret;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface JWTPayload {
  userId: string;
  email: string;
  name: string;
}

export function signToken(payload: JWTPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "7d" });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as JWTPayload;
  } catch {
    return null;
  }
}

export async function getAuthenticatedUser(req: Request) {
  try {
    const cookieHeader = req.headers.get("cookie") || "";
    const cookies = parseCookieHeader(cookieHeader);
    let token = cookies["token"] || "";

    if (!token) {
      const authHeader = req.headers.get("authorization") || "";
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.substring(7).trim();
      }
    }

    if (!token) return null;

    const decoded = verifyToken(token);
    if (!decoded) return null;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        role: true,
        themePreference: true,
        emailNotifications: true,
        targetRole: true,
        bio: true,
        isPremium: true,
        premiumUntil: true,
        createdAt: true,
      },
    });

    return user;
  } catch (error) {
    console.error("Auth verification error:", error);
    return null;
  }
}
