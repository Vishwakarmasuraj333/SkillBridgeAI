import crypto from "crypto";
import fs from "fs/promises";
import os from "os";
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

function resolveTmpStoragePath(storageKey: string): string {
  const baseName = path.basename(storageKey);
  if (!baseName || baseName !== storageKey || storageKey.includes("..") || storageKey.includes("/") || storageKey.includes("\\")) {
    throw new Error("Invalid document storage key.");
  }
  const tmpRoot = path.join(os.tmpdir(), "skillbridge-documents");
  return path.join(tmpRoot, baseName);
}

function isReadOnlyOrPermError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === "EROFS" || code === "EACCES" || code === "EPERM";
}

export async function savePrivateDocumentBuffer(storageKey: string, buffer: Buffer): Promise<void> {
  const targetPath = resolveSafeStoragePath(storageKey);
  try {
    const root = getDocumentStorageRoot();
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(targetPath, buffer, { mode: 0o600 });
  } catch (err) {
    if (!isReadOnlyOrPermError(err)) {
      throw err;
    }
    const tmpPath = resolveTmpStoragePath(storageKey);
    await fs.mkdir(path.dirname(tmpPath), { recursive: true });
    await fs.writeFile(tmpPath, buffer, { mode: 0o600 });
  }
}

export async function readPrivateDocumentBuffer(
  storageKey: string,
  fallbackDbBytes?: Uint8Array | Buffer | null
): Promise<Buffer> {
  const targetPath = resolveSafeStoragePath(storageKey);
  try {
    return await fs.readFile(targetPath);
  } catch {
    const tmpPath = resolveTmpStoragePath(storageKey);
    try {
      return await fs.readFile(tmpPath);
    } catch (tmpErr) {
      if (fallbackDbBytes && fallbackDbBytes.length > 0) {
        return Buffer.from(fallbackDbBytes);
      }
      throw tmpErr;
    }
  }
}

export async function deletePrivateDocumentFile(storageKey: string): Promise<boolean> {
  let deleted = false;
  const paths = [resolveSafeStoragePath(storageKey), resolveTmpStoragePath(storageKey)];
  for (const filePath of paths) {
    try {
      await fs.unlink(filePath);
      deleted = true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === "ENOENT" || isReadOnlyOrPermError(err)) {
        continue;
      }
      throw err;
    }
  }
  return deleted;
}

export function computeBufferSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function sanitizeDownloadFilename(name: string): string {
  return path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "document";
}
