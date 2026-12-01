function getDocumentLimits() {
  const maxFileBytes = Math.max(
    1024 * 1024,
    Number(process.env.DOCUMENT_MAX_FILE_BYTES || 10 * 1024 * 1024)
  );
  const maxPages = Math.max(1, Number(process.env.DOCUMENT_MAX_PAGES || 25));
  return {
    maxFileBytes,
    maxPages,
    maxImageDimension: 8000,
    maxImagePixels: 25_000_000,
    maxDocxUncompressedBytes: 50 * 1024 * 1024,
    maxDocxCompressionRatio: 100,
  };
}

export type SupportedDocumentType = "PDF" | "DOCX" | "TXT" | "PNG" | "JPEG" | "WEBP";

export interface DocumentValidationSuccess {
  ok: true;
  detectedType: SupportedDocumentType;
  canonicalMimeType: string;
  extension: string;
  estimatedPageCount: number | null;
  imageDimensions?: { width: number; height: number };
}

export interface DocumentValidationFailure {
  ok: false;
  code:
    | "EMPTY_FILE"
    | "FILE_TOO_LARGE"
    | "UNSUPPORTED_TYPE"
    | "SIGNATURE_MISMATCH"
    | "CORRUPTED_DOCUMENT"
    | "PASSWORD_PROTECTED"
    | "PAGE_LIMIT_EXCEEDED"
    | "DECOMPRESSION_BOMB"
    | "IMAGE_DIMENSIONS_EXCEEDED";
  message: string;
}

export type DocumentValidationResult = DocumentValidationSuccess | DocumentValidationFailure;

const ALLOWED_EXT_MAP: Record<string, { type: SupportedDocumentType; mime: string }> = {
  pdf: { type: "PDF", mime: "application/pdf" },
  docx: {
    type: "DOCX",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  txt: { type: "TXT", mime: "text/plain" },
  png: { type: "PNG", mime: "image/png" },
  jpg: { type: "JPEG", mime: "image/jpeg" },
  jpeg: { type: "JPEG", mime: "image/jpeg" },
  webp: { type: "WEBP", mime: "image/webp" },
};

const ALLOWED_MIME_ALIASES: Record<string, SupportedDocumentType> = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "text/plain": "TXT",
  "image/png": "PNG",
  "image/jpeg": "JPEG",
  "image/jpg": "JPEG",
  "image/webp": "WEBP",
};

function readPngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  if (!isPng) return null;
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

function readJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    return null;
  }
  let offset = 2;
  while (offset + 8 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 8 < buf.length) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x00) {
      offset += 2;
      continue;
    }
    const segLen = buf.readUInt16BE(offset + 2);
    if (segLen < 2) break;
    offset += 2 + segLen;
  }
  return { width: 1, height: 1 };
}

function readWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (
    buf.length < 16 ||
    buf.toString("ascii", 0, 4) !== "RIFF" ||
    buf.toString("ascii", 8, 12) !== "WEBP"
  ) {
    return null;
  }
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  return { width: 1, height: 1 };
}

/**
 * Inspects ZIP End-of-Central-Directory & Central Directory entries in a DOCX archive
 * to verify word/document.xml presence and guard against decompression bombs without unpacking.
 */
function inspectDocxArchive(buf: Buffer, maxUncompressedBytes: number, maxRatio: number): {
  valid: boolean;
  reason?: "corrupt" | "bomb";
} {
  if (buf.length < 22 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
    return { valid: false, reason: "corrupt" };
  }

  let eocdOffset = -1;
  const searchStart = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= searchStart; i--) {
    if (buf[i] === 0x50 && buf[i + 1] === 0x4b && buf[i + 2] === 0x05 && buf[i + 3] === 0x06) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return { valid: false, reason: "corrupt" };
  }

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  if (cdOffset >= buf.length || totalEntries === 0 || totalEntries > 5000) {
    return { valid: false, reason: "corrupt" };
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let sawWordDocXml = false;

  for (let idx = 0; idx < totalEntries && cursor + 46 <= eocdOffset; idx++) {
    if (buf[cursor] !== 0x50 || buf[cursor + 1] !== 0x4b || buf[cursor + 2] !== 0x01 || buf[cursor + 3] !== 0x02) {
      return { valid: false, reason: "corrupt" };
    }
    const compressedSize = buf.readUInt32LE(cursor + 20);
    const uncompressedSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > maxUncompressedBytes) {
      return { valid: false, reason: "bomb" };
    }
    if (compressedSize > 0 && uncompressedSize / compressedSize > maxRatio && uncompressedSize > 1024 * 1024) {
      return { valid: false, reason: "bomb" };
    }

    const entryName = buf.toString("utf8", cursor + 46, Math.min(buf.length, cursor + 46 + nameLen));
    if (entryName === "word/document.xml") {
      sawWordDocXml = true;
    }
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return sawWordDocXml ? { valid: true } : { valid: false, reason: "corrupt" };
}

export function validateUploadedDocument(params: {
  buffer: Buffer;
  fileName: string;
  declaredMimeType?: string | null;
}): DocumentValidationResult {
  const limits = getDocumentLimits();
  const { buffer, fileName, declaredMimeType } = params;

  if (!buffer || buffer.length === 0) {
    return { ok: false, code: "EMPTY_FILE", message: "Uploaded file is empty." };
  }

  if (buffer.length > limits.maxFileBytes) {
    return {
      ok: false,
      code: "FILE_TOO_LARGE",
      message: `File exceeds maximum allowed upload size of ${Math.round(limits.maxFileBytes / (1024 * 1024))} MB.`,
    };
  }

  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  const extSpec = ALLOWED_EXT_MAP[ext];
  if (!extSpec) {
    return {
      ok: false,
      code: "UNSUPPORTED_TYPE",
      message: `Unsupported file extension ".${ext || "unknown"}". Allowed types: PDF, DOCX, TXT, PNG, JPG, JPEG, WEBP.`,
    };
  }

  const normMime = (declaredMimeType || "").split(";")[0].trim().toLowerCase();
  if (normMime && normMime !== "application/octet-stream") {
    const mimeType = ALLOWED_MIME_ALIASES[normMime];
    if (!mimeType || mimeType !== extSpec.type) {
      return {
        ok: false,
        code: "SIGNATURE_MISMATCH",
        message: `Declared MIME type "${normMime}" does not match file extension ".${ext}".`,
      };
    }
  }

  if (extSpec.type === "PDF") {
    const head = buffer.toString("latin1", 0, Math.min(buffer.length, 1024));
    if (!head.includes("%PDF-")) {
      return {
        ok: false,
        code: "SIGNATURE_MISMATCH",
        message: "File content does not start with a valid %PDF signature.",
      };
    }
    const wholeLatin = buffer.toString("latin1");
    if (!wholeLatin.includes("%%EOF")) {
      return {
        ok: false,
        code: "CORRUPTED_DOCUMENT",
        message: "PDF structure appears truncated or corrupted (missing PDF trailer).",
      };
    }
    if (/\/Encrypt\b/.test(wholeLatin)) {
      return {
        ok: false,
        code: "PASSWORD_PROTECTED",
        message: "Password-protected or encrypted PDFs are not supported. Upload an unlocked PDF.",
      };
    }
    const pageMatches = wholeLatin.match(/\/Type\s*\/Page\b/g);
    const estimatedPages = pageMatches ? pageMatches.length : 1;
    if (estimatedPages > limits.maxPages) {
      return {
        ok: false,
        code: "PAGE_LIMIT_EXCEEDED",
        message: `PDF contains ~${estimatedPages} pages, exceeding the configured limit of ${limits.maxPages} pages.`,
      };
    }
    return {
      ok: true,
      detectedType: "PDF",
      canonicalMimeType: extSpec.mime,
      extension: "pdf",
      estimatedPageCount: estimatedPages,
    };
  }

  if (extSpec.type === "DOCX") {
    const inspection = inspectDocxArchive(
      buffer,
      limits.maxDocxUncompressedBytes,
      limits.maxDocxCompressionRatio
    );
    if (!inspection.valid) {
      return inspection.reason === "bomb"
        ? {
            ok: false,
            code: "DECOMPRESSION_BOMB",
            message: "DOCX archive exceeded safe decompression limits.",
          }
        : {
            ok: false,
            code: "CORRUPTED_DOCUMENT",
            message: "DOCX file is corrupted or missing required Word XML structure.",
          };
    }
    return {
      ok: true,
      detectedType: "DOCX",
      canonicalMimeType: extSpec.mime,
      extension: "docx",
      estimatedPageCount: null,
    };
  }

  if (extSpec.type === "TXT") {
    if (buffer.includes(0x00)) {
      return {
        ok: false,
        code: "SIGNATURE_MISMATCH",
        message: "Text file contains binary NUL bytes and cannot be parsed safely as UTF-8 text.",
      };
    }
    const decoded = buffer.toString("utf8").trim();
    if (!decoded) {
      return {
        ok: false,
        code: "EMPTY_FILE",
        message: "Uploaded text file has no readable text.",
      };
    }
    return {
      ok: true,
      detectedType: "TXT",
      canonicalMimeType: extSpec.mime,
      extension: "txt",
      estimatedPageCount: 1,
    };
  }

  // Image signatures + decompression bomb dimensions
  let dims: { width: number; height: number } | null = null;
  if (extSpec.type === "PNG") dims = readPngDimensions(buffer);
  else if (extSpec.type === "JPEG") dims = readJpegDimensions(buffer);
  else if (extSpec.type === "WEBP") dims = readWebpDimensions(buffer);

  if (!dims) {
    return {
      ok: false,
      code: "SIGNATURE_MISMATCH",
      message: `File binary header does not match valid ${extSpec.type} format.`,
    };
  }

  if (
    dims.width > limits.maxImageDimension ||
    dims.height > limits.maxImageDimension ||
    dims.width * dims.height > limits.maxImagePixels
  ) {
    return {
      ok: false,
      code: "IMAGE_DIMENSIONS_EXCEEDED",
      message: `Image dimensions (${dims.width}x${dims.height}) exceed safe processing limits (${limits.maxImageDimension}px max side).`,
    };
  }

  return {
    ok: true,
    detectedType: extSpec.type,
    canonicalMimeType: extSpec.mime,
    extension: ext === "jpeg" ? "jpg" : ext,
    estimatedPageCount: 1,
    imageDimensions: dims,
  };
}
