import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

export function getDocumentLimits() {
  const maxFileBytes = Math.max(
    1024 * 1024,
    Number(process.env.DOCUMENT_MAX_FILE_BYTES || 10 * 1024 * 1024)
  );
  const maxUserQuotaBytes = Math.max(
    maxFileBytes,
    Number(process.env.DOCUMENT_MAX_USER_QUOTA_BYTES || 50 * 1024 * 1024)
  );
  const maxPages = Math.max(1, Number(process.env.DOCUMENT_MAX_PAGES || 25));
  const retentionDays = Math.max(1, Number(process.env.DOCUMENT_RETENTION_DAYS || 30));

  return {
    maxFileBytes,
    maxUserQuotaBytes,
    maxPages,
    retentionDays,
    maxImageDimension: 8000,
    maxImagePixels: 25_000_000,
    maxDocxUncompressedBytes: 50 * 1024 * 1024,
    maxDocxCompressionRatio: 100,
  };
}

export function getDocumentStorageRoot(): string {
  const configured = process.env.DOCUMENT_STORAGE_DIR?.trim() || ".storage/documents";
  return path.isAbsolute(configured)
    ? path.resolve(configured)
    : path.resolve(process.cwd(), configured);
}

export function createRandomizedStorageKey(ext: string): string {
  const cleanExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  return `${crypto.randomUUID()}.${cleanExt}`;
}

/**
 * Resolves a storage key safely inside the private document storage directory,
 * blocking path traversal and symlink escapes.
 */
export function resolveSafeStoragePath(storageKey: string): string {
  const root = getDocumentStorageRoot();
  const baseName = path.basename(storageKey);
  if (!baseName || baseName !== storageKey || storageKey.includes("..") || storageKey.includes("/") || storageKey.includes("\\")) {
    throw new Error("Invalid document storage key.");
  }
  const resolved = path.resolve(root, baseName);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error("Storage path escapes private directory.");
  }
  return resolved;
}

export async function savePrivateDocumentBuffer(storageKey: string, buffer: Buffer): Promise<void> {
  const root = getDocumentStorageRoot();
  await fs.mkdir(root, { recursive: true });
  const targetPath = resolveSafeStoragePath(storageKey);
  await fs.writeFile(targetPath, buffer, { mode: 0o600 });
}

export async function readPrivateDocumentBuffer(storageKey: string): Promise<Buffer> {
  const targetPath = resolveSafeStoragePath(storageKey);
  return fs.readFile(targetPath);
}

export async function deletePrivateDocumentFile(storageKey: string): Promise<boolean> {
  try {
    const targetPath = resolveSafeStoragePath(storageKey);
    await fs.unlink(targetPath);
    return true;
  } catch (err: unknown) {
    if ((err as { code?: string })?.code === "ENOENT") {
      return false;
    }
    throw err;
  }
}

export function computeBufferSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function sanitizeDownloadFilename(name: string): string {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
}
