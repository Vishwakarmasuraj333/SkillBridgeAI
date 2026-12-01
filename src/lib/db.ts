import { PrismaClient } from "@prisma/client";

const RETRYABLE_PRISMA_CODES = new Set(["P1017", "P1001"]);

function isTransientConnectionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === "string" && RETRYABLE_PRISMA_CODES.has(code)) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return (
    msg.includes("server has closed the connection") ||
    msg.includes("connection reset") ||
    msg.includes("socket closed")
  );
}

function createExtendedPrismaClient() {
  const base = new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
    transactionOptions: {
      maxWait: 15000,
      timeout: 45000,
    },
  });

  // Automatically recover once from idle SSL socket drops (P1017) on remote cloud MySQL hosts
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          try {
            return await query(args);
          } catch (err) {
            if (!isTransientConnectionError(err)) {
              throw err;
            }
            await base.$disconnect().catch(() => undefined);
            return await query(args);
          }
        },
      },
    },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createExtendedPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: ExtendedPrismaClient | undefined;
};

export const prisma: ExtendedPrismaClient =
  globalForPrisma.prisma ?? createExtendedPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
