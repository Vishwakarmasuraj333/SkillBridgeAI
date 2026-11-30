export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ATTACHMENTS_PER_MESSAGE = 3;
export const MAX_EXTRACTED_CHARS = 12000;

export const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  ".pdf",
  ".txt",
  ".md",
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".json",
  ".sql",
  ".css",
  ".html",
  ".yml",
  ".yaml",
  ".csv",
]);

export function sanitizeAttachmentFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "attachment.txt";
  return base.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 120);
}

export function validateAttachmentFile(file: {
  name: string;
  size: number;
  type?: string;
}): { safeName: string; ext: string } {
  const safeName = sanitizeAttachmentFilename(file.name);
  const dotIdx = safeName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? safeName.slice(dotIdx).toLowerCase() : "";

  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(ext)) {
    throw new Error(
      `Unsupported file type "${ext || "unknown"}". Allowed: PDF, TXT, MD, and source code files (.ts, .tsx, .js, .py, .json, .sql, .css, .html, .yml, .csv).`
    );
  }

  if (file.size <= 0) {
    throw new Error("Uploaded attachment is empty.");
  }

  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error("Attachment exceeds the 5 MB per-file size limit.");
  }

  return { safeName, ext };
}
