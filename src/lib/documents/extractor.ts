import mammoth from "mammoth";
import { extractTextFromFileWithGemini, classifyGeminiError } from "../gemini";
import { extractTextFromPdf } from "../pdf";
import { getDocumentLimits } from "./storage";
import type { SupportedDocumentType } from "./validator";
import type { ExtractedPageSegment } from "./deterministic";

export {
  classifyDocumentHeuristically,
  extractDeterministicFields,
  type ExtractedPageSegment,
  type DeterministicFieldCandidate,
} from "./deterministic";

export type ExtractionOutcome =
  | "EXTRACTED_TEXT"
  | "OCR_TEXT"
  | "PARTIALLY_READABLE"
  | "PASSWORD_PROTECTED"
  | "CORRUPTED"
  | "EMPTY"
  | "UNSUPPORTED"
  | "AI_PROVIDER_FAILED";

export interface DocumentTextExtractionResult {
  outcome: ExtractionOutcome;
  method: string;
  fullText: string;
  pages: ExtractedPageSegment[];
  pageCount: number;
  ocrAttempted: boolean;
  warning?: string;
  errorCode?: string;
  errorMessage?: string;
}

const MAX_BOUNDED_TEXT_CHARS = 24000;

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitIntoPageSegments(text: string, estimatedPages: number | null): ExtractedPageSegment[] {
  const clean = normalizeExtractedText(text);
  if (!clean) return [];

  // Prefer explicit page markers if present
  const markerParts = clean.split(/\n*--\s*\d+\s+of\s+\d+\s*--\n*/g).map((p) => p.trim()).filter(Boolean);
  if (markerParts.length > 1) {
    return markerParts.map((part, idx) => ({ pageNumber: idx + 1, text: part }));
  }

  const targetPages = Math.max(1, Math.min(estimatedPages || 1, 25));
  if (targetPages === 1 || clean.length < 1800) {
    return [{ pageNumber: 1, text: clean }];
  }

  const chunkSize = Math.ceil(clean.length / targetPages);
  const segments: ExtractedPageSegment[] = [];
  for (let i = 0; i < targetPages; i++) {
    const slice = clean.slice(i * chunkSize, (i + 1) * chunkSize).trim();
    if (slice) segments.push({ pageNumber: i + 1, text: slice });
  }
  return segments;
}

function formatFriendlyOcrError(classified: ReturnType<typeof classifyGeminiError>, rawErr: unknown): string {
  switch (classified.category) {
    case "hard_quota_exhausted":
      return "Gemini API daily quota reached for OCR/Vision requests. Wait for quota reset, enable billing, or upload a digital PDF, DOCX, or TXT document (processed locally without OCR quota).";
    case "rate_limited":
      return "Gemini API rate limit reached temporarily. Please wait briefly and re-run processing.";
    case "invalid_credentials":
      return "Gemini API credentials failed. Verify GEMINI_API_KEY in .env.";
    case "model_not_found":
      return "Configured Gemini OCR model was not found. Check GEMINI_MODEL in .env.";
    case "transient_outage":
      return "Gemini OCR service timed out or was temporarily unavailable. Please retry.";
    default: {
      const msg = rawErr instanceof Error ? rawErr.message : "OCR processing failed.";
      return msg.length > 240 ? `${msg.slice(0, 240)}...` : msg;
    }
  }
}

export async function extractDocumentContent(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  detectedType: SupportedDocumentType;
  estimatedPageCount: number | null;
}): Promise<DocumentTextExtractionResult> {
  const { buffer, fileName, mimeType, detectedType, estimatedPageCount } = params;
  const limits = getDocumentLimits();

  if (detectedType === "TXT") {
    const text = normalizeExtractedText(buffer.toString("utf8")).slice(0, MAX_BOUNDED_TEXT_CHARS);
    if (!text) {
      return {
        outcome: "EMPTY",
        method: "utf8-text",
        fullText: "",
        pages: [],
        pageCount: 1,
        ocrAttempted: false,
        errorCode: "EMPTY_DOCUMENT",
        errorMessage: "Text file contained no readable characters.",
      };
    }
    return {
      outcome: "EXTRACTED_TEXT",
      method: "utf8-text",
      fullText: text,
      pages: [{ pageNumber: 1, text }],
      pageCount: 1,
      ocrAttempted: false,
    };
  }

  if (detectedType === "DOCX") {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = normalizeExtractedText(result.value || "").slice(0, MAX_BOUNDED_TEXT_CHARS);
      if (text.length < 10) {
        return {
          outcome: "EMPTY",
          method: "docx-mammoth",
          fullText: text,
          pages: text ? [{ pageNumber: 1, text }] : [],
          pageCount: 1,
          ocrAttempted: false,
          errorCode: "EMPTY_DOCUMENT",
          errorMessage: "DOCX document contains insufficient readable text.",
        };
      }
      const segments = splitIntoPageSegments(text, 1);
      return {
        outcome: "EXTRACTED_TEXT",
        method: "docx-mammoth",
        fullText: text,
        pages: segments,
        pageCount: segments.length,
        ocrAttempted: false,
      };
    } catch (err) {
      return {
        outcome: "CORRUPTED",
        method: "docx-mammoth",
        fullText: "",
        pages: [],
        pageCount: 0,
        ocrAttempted: false,
        errorCode: "DOCX_PARSE_ERROR",
        errorMessage: err instanceof Error ? err.message : "Failed to parse DOCX XML.",
      };
    }
  }

  if (detectedType === "PDF") {
    let parsedText = "";
    try {
      parsedText = normalizeExtractedText(await extractTextFromPdf(buffer));
    } catch {
      parsedText = "";
    }

    if (parsedText.length >= 40) {
      const bounded = parsedText.slice(0, MAX_BOUNDED_TEXT_CHARS);
      const pages = splitIntoPageSegments(bounded, estimatedPageCount).slice(0, limits.maxPages);
      const isTruncated = parsedText.length > MAX_BOUNDED_TEXT_CHARS;
      return {
        outcome: isTruncated ? "PARTIALLY_READABLE" : "EXTRACTED_TEXT",
        method: "pdf-parse-v2",
        fullText: bounded,
        pages,
        pageCount: pages.length || 1,
        ocrAttempted: false,
        warning: isTruncated
          ? `Document text truncated at ${MAX_BOUNDED_TEXT_CHARS} characters for safe bounded processing.`
          : undefined,
      };
    }

    // Scanned or image-only PDF: attempt Gemini Vision OCR
    if (!process.env.GEMINI_API_KEY?.trim()) {
      return {
        outcome: "EMPTY",
        method: "pdf-parse-v2",
        fullText: parsedText,
        pages: [],
        pageCount: estimatedPageCount || 1,
        ocrAttempted: false,
        errorCode: "OCR_UNAVAILABLE",
        errorMessage:
          "PDF contains no searchable text (likely scanned), and GEMINI_API_KEY is not configured for OCR.",
      };
    }

    try {
      const ocrText = normalizeExtractedText(
        await extractTextFromFileWithGemini(buffer, "application/pdf", fileName)
      ).slice(0, MAX_BOUNDED_TEXT_CHARS);

      if (ocrText.length < 20) {
        return {
          outcome: "EMPTY",
          method: "gemini-pdf-ocr",
          fullText: ocrText,
          pages: [],
          pageCount: estimatedPageCount || 1,
          ocrAttempted: true,
          errorCode: "OCR_EMPTY",
          errorMessage: "OCR completed but could not extract legible text from this scanned PDF.",
        };
      }

      const pages = splitIntoPageSegments(ocrText, estimatedPageCount);
      return {
        outcome: "OCR_TEXT",
        method: "gemini-pdf-ocr",
        fullText: ocrText,
        pages,
        pageCount: pages.length || 1,
        ocrAttempted: true,
      };
    } catch (err) {
      const classified = classifyGeminiError(err);
      return {
        outcome: "AI_PROVIDER_FAILED",
        method: "gemini-pdf-ocr",
        fullText: parsedText,
        pages: [],
        pageCount: estimatedPageCount || 1,
        ocrAttempted: true,
        errorCode: classified.category.toUpperCase(),
        errorMessage: formatFriendlyOcrError(classified, err),
      };
    }
  }

  // Image OCR (PNG / JPEG / WEBP)
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return {
      outcome: "AI_PROVIDER_FAILED",
      method: "gemini-image-ocr",
      fullText: "",
      pages: [],
      pageCount: 1,
      ocrAttempted: false,
      errorCode: "AI_NOT_CONFIGURED",
      errorMessage: "Image OCR requires GEMINI_API_KEY configured on the server.",
    };
  }

  try {
    const ocrText = normalizeExtractedText(
      await extractTextFromFileWithGemini(buffer, mimeType, fileName)
    ).slice(0, MAX_BOUNDED_TEXT_CHARS);

    if (ocrText.length < 15) {
      return {
        outcome: "EMPTY",
        method: "gemini-image-ocr",
        fullText: ocrText,
        pages: [],
        pageCount: 1,
        ocrAttempted: true,
        errorCode: "OCR_EMPTY",
        errorMessage: "OCR returned insufficient readable text for this image.",
      };
    }

    return {
      outcome: "OCR_TEXT",
      method: "gemini-image-ocr",
      fullText: ocrText,
      pages: [{ pageNumber: 1, text: ocrText }],
      pageCount: 1,
      ocrAttempted: true,
    };
  } catch (err) {
    const classified = classifyGeminiError(err);
    return {
      outcome: "AI_PROVIDER_FAILED",
      method: "gemini-image-ocr",
      fullText: "",
      pages: [],
      pageCount: 1,
      ocrAttempted: true,
      errorCode: classified.category.toUpperCase(),
      errorMessage: formatFriendlyOcrError(classified, err),
    };
  }
}

// Deterministic helpers moved cleanly to ./deterministic and re-exported above.
