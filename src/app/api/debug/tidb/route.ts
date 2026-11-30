import { NextResponse } from "next/server";
import mysql from "mysql2/promise";
import { getAuthenticatedUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    return NextResponse.json({
      ok: false,
      databaseUrlConfigured: false,
      database: null,
      errorCode: "MISSING_ENV",
      errorMessage: "DATABASE_URL environment variable is not defined.",
      hint: "Add DATABASE_URL to your .env file or Vercel environment variables.",
    });
  }

  let connection;
  try {
    const cleanUrl = dbUrl.trim();
    const urlObj = new URL(cleanUrl.startsWith("mysql://") ? cleanUrl : `mysql://${cleanUrl}`);

    connection = await mysql.createConnection({
      host: urlObj.hostname,
      port: urlObj.port ? parseInt(urlObj.port, 10) : 4000,
      user: urlObj.username,
      password: urlObj.password ? decodeURIComponent(urlObj.password) : undefined,
      database: urlObj.pathname.replace(/^\//, "") || "skillbridge_db",
      ssl: {
        rejectUnauthorized: true,
      },
    });

    const [rows] = await connection.query<mysql.RowDataPacket[]>("SELECT DATABASE() as db");
    const dbName = String(rows?.[0]?.db || "unknown");

    await connection.end();

    return NextResponse.json({
      ok: true,
      databaseUrlConfigured: true,
      database: dbName,
      message: "Database connection working",
    });
  } catch (err: unknown) {
    if (connection) {
      try {
        await connection.end();
      } catch {
        // ignore close failure
      }
    }

    const errMsg = err instanceof Error ? err.message : String(err);
    const errCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code || "")
        : "";
    let hint = "Verify database URL is correct and public endpoint is allowed.";

    if (errCode === "ER_ACCESS_DENIED_ERROR" || errMsg.includes("Access denied")) {
      hint =
        "Username/password is incorrect. If the password has special characters like @ : / ? # & %, it MUST be URL encoded (e.g. @ becomes %40).";
    } else if (errCode === "ER_BAD_DB_ERROR" || errMsg.includes("Unknown database")) {
      hint = "The database name does not exist on the server.";
    } else if (
      errCode === "ETIMEDOUT" ||
      errCode === "ENOTFOUND" ||
      errMsg.includes("timeout") ||
      errMsg.includes("reach")
    ) {
      hint =
        "Connection timed out. Check cluster status, authorized IP networks, and outgoing port access.";
    } else if (errMsg.includes("SSL") || errMsg.includes("ssl") || errMsg.includes("handshake")) {
      hint = "SSL handshake failed. Append '?ssl-mode=REQUIRED' or strict SSL params to DATABASE_URL.";
    }

    return NextResponse.json({
      ok: false,
      databaseUrlConfigured: true,
      errorCode: errCode || "CONNECTION_FAILED",
      errorMessage: errMsg,
      hint,
    });
  }
}
