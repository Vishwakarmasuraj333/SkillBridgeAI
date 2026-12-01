import type { FormFieldSchemaItem } from "./templates";

export interface SourceFieldFact {
  id: string;
  fieldKey: string;
  documentId: string;
  documentName: string;
  value: unknown;
  pageNumber: number | null;
  sourceSection: string | null;
  evidenceSnippet: string | null;
  extractionMethod: string;
  confidence: number | null;
  reviewStatus: string;
}

export interface ConflictCandidate {
  documentId: string;
  documentName: string;
  value: unknown;
  pageNumber: number | null;
  evidenceSnippet: string | null;
}

export interface MappedFormFieldMeta {
  fieldKey: string;
  label: string;
  type: FormFieldSchemaItem["type"];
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
  conflicts: ConflictCandidate[];
}

function normalizeComparable(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim().toLowerCase()).sort().join("|");
  }
  return String(val).trim().toLowerCase();
}

function isEmptyValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "string") return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function coerceCompatibleValue(raw: unknown, targetType: FormFieldSchemaItem["type"]): unknown {
  if (isEmptyValue(raw)) return null;
  if (targetType === "list") {
    if (Array.isArray(raw)) return raw.map(String).filter((x) => x.trim().length > 0);
    return String(raw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (targetType === "url") {
    const first = Array.isArray(raw) ? raw[0] : raw;
    if (!first) return null;
    const str = String(first).trim();
    return /^https?:\/\//i.test(str) ? str : null;
  }
  if (targetType === "number") {
    const first = Array.isArray(raw) ? raw[0] : raw;
    const num = Number(first);
    return Number.isFinite(num) ? num : null;
  }
  return Array.isArray(raw) ? raw.map(String).join(", ") : String(raw).trim();
}

export function validateFormFieldValue(
  field: FormFieldSchemaItem,
  value: unknown
): string | null {
  if (field.required && isEmptyValue(value)) {
    return `${field.label} is required.`;
  }
  if (isEmptyValue(value)) {
    return null;
  }

  const str = Array.isArray(value) ? value.join(", ") : String(value).trim();

  if (field.type === "email") {
    if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(str)) {
      return "Enter a valid email address.";
    }
  } else if (field.type === "phone") {
    const digits = str.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      return "Phone number must contain between 7 and 15 digits.";
    }
  } else if (field.type === "url") {
    if (!/^https?:\/\/[^\s]+$/i.test(str)) {
      return "Must be a valid http:// or https:// URL.";
    }
  } else if (field.type === "date") {
    if (
      !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(str) &&
      Number.isNaN(Date.parse(str))
    ) {
      return "Enter a valid date (YYYY-MM-DD or YYYY-MM).";
    }
  } else if (field.type === "number") {
    if (!Number.isFinite(Number(str))) {
      return "Must be a numeric value.";
    }
  }

  return null;
}

export function mapSourcesToFormTemplate(params: {
  fieldsSchema: FormFieldSchemaItem[];
  sourceFacts: SourceFieldFact[];
  existingValues?: Record<string, unknown>;
  existingMetadata?: Record<string, Partial<MappedFormFieldMeta>>;
  trustedDocumentId?: string | null;
}): {
  fieldValues: Record<string, unknown>;
  fieldMetadata: Record<string, MappedFormFieldMeta>;
  missingRequiredFields: string[];
  validationErrors: Record<string, string>;
  conflictsDetected: number;
} {
  const { fieldsSchema, sourceFacts, existingValues = {}, existingMetadata = {}, trustedDocumentId } = params;

  const fieldValues: Record<string, unknown> = {};
  const fieldMetadata: Record<string, MappedFormFieldMeta> = {};
  const missingRequiredFields: string[] = [];
  const validationErrors: Record<string, string> = {};
  let conflictsDetected = 0;

  for (const field of fieldsSchema) {
    const matchingFacts = sourceFacts.filter(
      (fact) =>
        fact.reviewStatus !== "REJECTED" &&
        field.compatibleKeys.includes(fact.fieldKey) &&
        coerceCompatibleValue(fact.value, field.type) !== null
    );

    // Group distinct values across documents to detect real conflicts
    const uniqueCandidates: ConflictCandidate[] = [];
    const seenNormalized = new Set<string>();
    for (const fact of matchingFacts) {
      const coerced = coerceCompatibleValue(fact.value, field.type);
      const norm = normalizeComparable(coerced);
      if (norm && !seenNormalized.has(norm)) {
        seenNormalized.add(norm);
        uniqueCandidates.push({
          documentId: fact.documentId,
          documentName: fact.documentName,
          value: coerced,
          pageNumber: fact.pageNumber,
          evidenceSnippet: fact.evidenceSnippet,
        });
      }
    }

    const prevMeta = existingMetadata[field.key];
    const isManuallyEdited = Boolean(prevMeta?.manuallyEdited);

    // Select preferred fact: trusted document > APPROVED/EDITED > first available
    const preferredFact =
      (trustedDocumentId
        ? matchingFacts.find((f) => f.documentId === trustedDocumentId)
        : undefined) ||
      matchingFacts.find((f) => f.reviewStatus === "EDITED" || f.reviewStatus === "APPROVED") ||
      matchingFacts[0];

    const suggestedValue = preferredFact
      ? coerceCompatibleValue(preferredFact.value, field.type)
      : null;

    // Never silently replace manually edited values
    const resolvedValue = isManuallyEdited
      ? existingValues[field.key] ?? null
      : suggestedValue ?? existingValues[field.key] ?? null;

    const validationError = validateFormFieldValue(field, resolvedValue);
    if (validationError) {
      validationErrors[field.key] = validationError;
      if (field.required && isEmptyValue(resolvedValue)) {
        missingRequiredFields.push(field.key);
      }
    }

    const conflicts = uniqueCandidates.length > 1 ? uniqueCandidates : [];
    if (conflicts.length > 0) {
      conflictsDetected++;
    }

    fieldValues[field.key] = resolvedValue;
    fieldMetadata[field.key] = {
      fieldKey: field.key,
      label: field.label,
      type: field.type,
      required: field.required,
      suggestedValue,
      sourceDocumentId: preferredFact?.documentId ?? prevMeta?.sourceDocumentId ?? null,
      sourceDocumentName: preferredFact?.documentName ?? prevMeta?.sourceDocumentName ?? null,
      pageNumber: preferredFact?.pageNumber ?? prevMeta?.pageNumber ?? null,
      evidenceSnippet: preferredFact?.evidenceSnippet ?? prevMeta?.evidenceSnippet ?? null,
      extractionMethod: preferredFact?.extractionMethod ?? prevMeta?.extractionMethod ?? null,
      confidence: preferredFact?.confidence ?? prevMeta?.confidence ?? null,
      manuallyEdited: isManuallyEdited,
      approvalState: isManuallyEdited
        ? "EDITED"
        : prevMeta?.approvalState === "APPROVED"
        ? "APPROVED"
        : isEmptyValue(resolvedValue)
        ? "MISSING"
        : "SUGGESTED",
      validationError,
      conflicts,
    };
  }

  return {
    fieldValues,
    fieldMetadata,
    missingRequiredFields,
    validationErrors,
    conflictsDetected,
  };
}
