import { extractTextFromPdf, cleanExtractedText } from "@/lib/pdf";
import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_EXTRACTED_CHARS,
  sanitizeAttachmentFilename,
  validateAttachmentFile,
} from "./attachment-validation";

export {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_MESSAGE,
  MAX_EXTRACTED_CHARS,
  sanitizeAttachmentFilename,
  validateAttachmentFile,
};

export interface ExtractedAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  extractedChars: number;
  content: string;
}

export async function extractAttachmentContent(params: {
  buffer: Buffer;
  name: string;
  mimeType: string;
  size: number;
}): Promise<ExtractedAttachment> {
  const { safeName, ext } = validateAttachmentFile({
    name: params.name,
    size: params.size,
    type: params.mimeType,
  });

  let rawText = "";
  if (ext === ".pdf" || params.mimeType === "application/pdf") {
    const extracted = await extractTextFromPdf(params.buffer);
    rawText = cleanExtractedText(extracted);
  } else {
    const sample = params.buffer.subarray(0, Math.min(params.buffer.length, 2048));
    if (sample.includes(0)) {
      throw new Error("Binary file content is not valid UTF-8 text.");
    }
    rawText = params.buffer.toString("utf-8").trim();
  }

  if (!rawText) {
    throw new Error(`No readable text could be extracted from ${safeName}.`);
  }

  const truncated = rawText.slice(0, MAX_EXTRACTED_CHARS);
  return {
    name: safeName,
    mimeType: params.mimeType || (ext === ".pdf" ? "application/pdf" : "text/plain"),
    sizeBytes: params.size,
    extractedChars: truncated.length,
    content: truncated,
  };
}
