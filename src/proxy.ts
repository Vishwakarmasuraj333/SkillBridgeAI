import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

function hasPlausibleJwtCookie(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  return parts.length === 3 && parts.every((part) => part.length > 0);
}

/**
 * Next.js 16 request proxy enforcing session cookie presence before rendering /dashboard routes.
 * Full cryptographic JWT + database user verification runs inside DashboardLayout and API handlers.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get("token")?.value;
  if (!hasPlausibleJwtCookie(token)) {
    const loginUrl = new URL("/login", request.url);
    const requestedPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    if (requestedPath && requestedPath !== "/dashboard") {
      loginUrl.searchParams.set("redirect", requestedPath);
    }
    const response = NextResponse.redirect(loginUrl);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
