import { execSync } from "child_process";

try {
  await import("dotenv/config");
} catch {
  // Ignore if dotenv is unavailable in the build stage
}

const dbUrl = process.env.DATABASE_URL?.trim();

if (!dbUrl || dbUrl.includes("ci_user:ci_pass@127.0.0.1")) {
  console.log("[sync-db] Skipping prisma db push (no live DATABASE_URL configured).");
  process.exit(0);
}

try {
  console.log("[sync-db] Syncing Prisma schema to database...");
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    timeout: 45000,
  });
} catch (err) {
  console.warn(
    "[sync-db] Non-fatal warning: unable to run prisma db push during build:",
    err instanceof Error ? err.message : String(err)
  );
}
