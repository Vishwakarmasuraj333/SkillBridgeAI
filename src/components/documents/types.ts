export interface DocumentJobDto {
  id: string;
  idempotencyKey: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface DocumentExtractedFieldDto {
  id: string;
  fieldKey: string;
  extractedValue: unknown;
  editedValue: unknown;
  sourceDocumentId: string;
  pageNumber: number | null;
  sourceSection: string | null;
  evidenceSnippet: string | null;
  extractionMethod: string;
  confidence: number | null;
  reviewStatus: "PENDING" | "APPROVED" | "EDITED" | "REJECTED";
}

export interface DocumentExtractionDto {
  id: string;
  schemaVersion: string;
  documentType: string | null;
  documentDate: string | null;
  expiryDate: string | null;
  referenceNumber: string | null;
  summary: string | null;
  structuredData: Record<string, unknown>;
  modelUsed: string | null;
  provider: string | null;
  createdAt: string;
  fields: DocumentExtractedFieldDto[];
}

export interface DocumentRecordDto {
  id: string;
  originalFileName: string;
  mimeType: string;
  detectedFileType: "PDF" | "DOCX" | "TXT" | "PNG" | "JPEG" | "WEBP";
  sizeBytes: number;
  status: string;
  extractionMethod: string | null;
  extractionOutcome: string | null;
  pageCount: number | null;
  extractedCharCount: number;
  rawTextPreview?: string | null;
  retentionExpiresAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  jobs?: DocumentJobDto[];
  extractions?: DocumentExtractionDto[];
}

export interface FormFieldSchemaDto {
  key: string;
  label: string;
  type: "text" | "textarea" | "email" | "phone" | "url" | "date" | "number" | "list";
  required: boolean;
  compatibleKeys: string[];
  placeholder?: string;
  helpText?: string;
}

export interface FormTemplateDto {
  id: string;
  slug: string;
  version: string;
  name: string;
  description: string | null;
  category: string;
  fieldsSchema: FormFieldSchemaDto[];
  isSystem: boolean;
}

export interface ConflictCandidateDto {
  documentId: string;
  documentName: string;
  value: unknown;
  pageNumber: number | null;
  evidenceSnippet: string | null;
}

export interface MappedFormFieldMetaDto {
  fieldKey: string;
  label: string;
  type: FormFieldSchemaDto["type"];
  required: boolean;
  suggestedValue: unknown;
  sourceDocumentId: string | null;
  sourceDocumentName: string | null;
  pageNumber: number | null;
  evidenceSnippet: string | null;
  extractionMethod: string | null;
  confidence: number | null;
  manuallyEdited: boolean;
  approvalState: "SUGGESTED" | "APPROVED" | "EDITED" | "MISSING";
  validationError: string | null;
  conflicts: ConflictCandidateDto[];
}

export interface FormDraftDto {
  id: string;
  templateId: string;
  title: string;
  status: "DRAFT" | "VALIDATED" | "READY_FOR_EXPORT";
  sourceDocumentIds: string[];
  fieldValues: Record<string, unknown>;
  fieldMetadata: Record<string, MappedFormFieldMetaDto>;
  lastValidatedAt: string | null;
  createdAt: string;
  updatedAt: string;
  template: FormTemplateDto;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatFriendlyDocumentError(raw: string | null | undefined): string {
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (
    lower.includes("resource_exhausted") ||
    lower.includes("generaterequestsperday") ||
    lower.includes("exceeded your current quota")
  ) {
    return "Gemini API daily quota reached for OCR/Vision requests. Wait for quota reset, upgrade billing, or upload a searchable PDF, DOCX, or TXT document (which extracts locally without consuming OCR quota).";
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return "Gemini API rate limit reached temporarily. Wait a few seconds and click Process to retry.";
  }
  if (lower.includes("api_key_invalid") || lower.includes("invalid api key")) {
    return "Gemini API key is invalid or unauthorized. Verify GEMINI_API_KEY in .env.";
  }
  return raw.length > 260 ? `${raw.slice(0, 260)}...` : raw;
}

export function stringifyFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map((v) => String(v)).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
