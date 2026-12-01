"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  Play,
  Trash2,
  AlertTriangle,
  FileText,
  Loader2,
  Eye,
  Clock,
  Save,
} from "lucide-react";
import {
  formatFileSize,
  formatFriendlyDocumentError,
  stringifyFieldValue,
  type DocumentExtractedFieldDto,
  type DocumentRecordDto,
} from "./types";

interface DocumentReviewWorkspaceProps {
  documents: DocumentRecordDto[];
  selectedDocId: string | null;
  onSelectDoc: (id: string) => void;
  onRefreshList: () => Promise<void> | void;
}

const STATUS_BADGE_MAP: Record<string, string> = {
  UPLOADED: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  QUEUED: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
  EXTRACTING: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
  ANALYZING: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
  NEEDS_REVIEW: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  COMPLETED: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  FAILED: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
};

export default function DocumentReviewWorkspace({
  documents,
  selectedDocId,
  onSelectDoc,
  onRefreshList,
}: DocumentReviewWorkspaceProps) {
  const [loadedDetail, setLoadedDetail] = useState<DocumentRecordDto | null>(null);
  const [runSeq, setRunSeq] = useState(0);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [savingReview, setSavingReview] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draftEdits, setDraftEdits] = useState<Record<string, { value: string; status: DocumentExtractedFieldDto["reviewStatus"] }>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDocId) {
      return;
    }

    let cancelled = false;
    async function loadDetail() {
      setLoadingDetail(true);
      setErrorBanner(null);
      setFeedback(null);
      try {
        const res = await fetch(`/api/documents/${selectedDocId}`);
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setErrorBanner(data.error || "Unable to load document details.");
          return;
        }
        if (!cancelled && data.document) {
          setLoadedDetail(data.document);
          const fields: DocumentExtractedFieldDto[] = data.document.extractions?.[0]?.fields ?? [];
          const initEdits: Record<string, { value: string; status: DocumentExtractedFieldDto["reviewStatus"] }> = {};
          for (const f of fields) {
            initEdits[f.id] = {
              value: stringifyFieldValue(f.editedValue ?? f.extractedValue),
              status: f.reviewStatus,
            };
          }
          setDraftEdits(initEdits);
        }
      } catch {
        if (!cancelled) setErrorBanner("Network error while loading document details.");
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [selectedDocId]);

  async function triggerProcess(docId: string) {
    const nextSeq = runSeq + 1;
    setRunSeq(nextSeq);
    setProcessingId(docId);
    setErrorBanner(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/documents/${docId}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey: `manual-${docId.slice(-6)}-${nextSeq}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Document processing failed.");
      } else {
        setFeedback("Document processed and structured fields updated.");
      }
      await onRefreshList();
      if (selectedDocId === docId) {
        const refreshRes = await fetch(`/api/documents/${docId}`);
        const refreshJson = await refreshRes.json();
        if (refreshRes.ok && refreshJson.document) {
          setLoadedDetail(refreshJson.document);
          const fields: DocumentExtractedFieldDto[] = refreshJson.document.extractions?.[0]?.fields ?? [];
          const nextEdits: Record<string, { value: string; status: DocumentExtractedFieldDto["reviewStatus"] }> = {};
          for (const f of fields) {
            nextEdits[f.id] = {
              value: stringifyFieldValue(f.editedValue ?? f.extractedValue),
              status: f.reviewStatus,
            };
          }
          setDraftEdits(nextEdits);
        }
      }
    } catch {
      setErrorBanner("Failed to process document.");
    } finally {
      setProcessingId(null);
    }
  }

  async function saveFieldReviews(markCompleted: boolean) {
    if (!detail) return;
    setSavingReview(true);
    setErrorBanner(null);
    setFeedback(null);

    try {
      const payload = {
        fields: Object.entries(draftEdits).map(([id, entry]) => ({
          id,
          reviewStatus: entry.status,
          editedValue: entry.value,
        })),
        markCompleted,
      };

      const res = await fetch(`/api/documents/${detail.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to save field review.");
        return;
      }

      if (data.document) {
        setLoadedDetail(data.document);
      }
      setFeedback(
        markCompleted
          ? "Review saved and document marked COMPLETED."
          : "Field edits and approval statuses saved."
      );
      await onRefreshList();
    } catch {
      setErrorBanner("Network error while saving review.");
    } finally {
      setSavingReview(false);
    }
  }

  async function handleDelete(docId: string) {
    setDeletingId(docId);
    setErrorBanner(null);
    try {
      const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorBanner(data.error || "Failed to delete document.");
        return;
      }
      setConfirmDeleteId(null);
      if (loadedDetail?.id === docId) setLoadedDetail(null);
      await onRefreshList();
    } catch {
      setErrorBanner("Network error while deleting document.");
    } finally {
      setDeletingId(null);
    }
  }

  const detail = selectedDocId && loadedDetail?.id === selectedDocId ? loadedDetail : null;
  const latestExtraction = detail?.extractions?.[0] ?? null;
  const extractedFields = latestExtraction?.fields ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Document List Sidebar */}
      <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 shadow-sm space-y-3 h-fit">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-foreground">
            Your Documents ({documents.length})
          </h3>
        </div>

        {documents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
            No documents uploaded yet. Upload a PDF, DOCX, TXT, PNG, JPEG, or WEBP above to start.
          </div>
        ) : (
          <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
            {documents.map((doc) => {
              const isSelected = doc.id === selectedDocId;
              const badgeCls =
                STATUS_BADGE_MAP[doc.status] ||
                "bg-muted text-muted-foreground border-border";
              return (
                <div
                  key={doc.id}
                  className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-500/5"
                      : "border-border hover:border-emerald-500/40"
                  }`}
                  onClick={() => onSelectDoc(doc.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {doc.originalFileName}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {doc.detectedFileType} • {formatFileSize(doc.sizeBytes)}
                        {doc.pageCount ? ` • ${doc.pageCount} pg` : ""}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}`}>
                      {doc.status}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerProcess(doc.id);
                      }}
                      disabled={processingId === doc.id}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      {processingId === doc.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3 text-emerald-600" />
                      )}
                      {doc.status === "UPLOADED" || doc.status === "FAILED" ? "Process" : "Re-run"}
                    </button>

                    {confirmDeleteId === doc.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc.id)}
                          disabled={deletingId === doc.id}
                          className="rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-border px-2 py-1 text-[11px]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(doc.id);
                        }}
                        aria-label={`Delete ${doc.originalFileName}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview + Extracted Field Review */}
      <div className="lg:col-span-8 space-y-4">
        {loadingDetail && (
          <div className="rounded-xl border border-border bg-card p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            Loading document extraction and evidence...
          </div>
        )}

        {!loadingDetail && !detail && (
          <div className="rounded-xl border border-border bg-card p-10 text-center space-y-2">
            <FileText className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              Select a document to preview & verify extracted fields
            </p>
            <p className="text-xs text-muted-foreground">
              Inspect evidence snippets, page numbers, confidence scores, and approve or edit every extracted value.
            </p>
          </div>
        )}

        {!loadingDetail && detail && (
          <div className="space-y-4">
            {errorBanner && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
                {errorBanner}
              </div>
            )}

            {feedback && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
                {feedback}
              </div>
            )}

            {detail.errorMessage && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">{detail.extractionOutcome || detail.errorCode}: </span>
                  {formatFriendlyDocumentError(detail.errorMessage)}
                </div>
              </div>
            )}

            {/* Document Preview Card */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Eye className="h-4 w-4 text-emerald-600" />
                    Source Preview: {detail.originalFileName}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Method: {detail.extractionMethod || "pending"} • Outcome: {detail.extractionOutcome || "UPLOADED"} • Characters: {detail.extractedCharCount}
                  </p>
                </div>
                <a
                  href={`/api/documents/${detail.id}/file?download=1`}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Download Original
                </a>
              </div>

              {detail.detectedFileType === "PDF" ? (
                <iframe
                  title={`Preview of ${detail.originalFileName}`}
                  src={`/api/documents/${detail.id}/file`}
                  className="h-64 w-full rounded-lg border border-border bg-muted/20"
                />
              ) : detail.detectedFileType === "PNG" ||
                detail.detectedFileType === "JPEG" ||
                detail.detectedFileType === "WEBP" ? (
                <div className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/20 p-3 flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/documents/${detail.id}/file`}
                    alt={detail.originalFileName}
                    className="max-h-64 object-contain rounded"
                  />
                </div>
              ) : (
                <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-muted/30 p-3 text-xs text-foreground whitespace-pre-wrap font-mono">
                  {detail.rawTextPreview || "Process this document to inspect extracted text preview."}
                </pre>
              )}
            </div>

            {/* Extracted Fields Review */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Extracted Fields & Evidence ({extractedFields.length})
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {latestExtraction?.summary || "Run document processing to extract structured facts with citations."}
                  </p>
                </div>
                {extractedFields.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingReview}
                      onClick={() => saveFieldReviews(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Edits
                    </button>
                    <button
                      type="button"
                      disabled={savingReview}
                      onClick={() => saveFieldReviews(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {savingReview ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      Approve & Complete
                    </button>
                  </div>
                )}
              </div>

              {extractedFields.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  No structured fields available yet. Click <strong>Process</strong> on this document.
                </div>
              ) : (
                <div className="space-y-3">
                  {extractedFields.map((field) => {
                    const current = draftEdits[field.id] ?? {
                      value: stringifyFieldValue(field.editedValue ?? field.extractedValue),
                      status: field.reviewStatus,
                    };
                    return (
                      <div
                        key={field.id}
                        className="rounded-lg border border-border p-3 space-y-2 bg-background/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-foreground">
                              {field.fieldKey}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              {field.extractionMethod}
                            </span>
                            {field.pageNumber && (
                              <span className="rounded bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-700 dark:text-cyan-300">
                                Page {field.pageNumber}
                              </span>
                            )}
                            {typeof field.confidence === "number" && (
                              <span className="rounded bg-teal-500/10 px-1.5 py-0.5 text-[10px] text-teal-700 dark:text-teal-300">
                                {Math.round(field.confidence * 100)}% conf.
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [field.id]: { ...current, status: "APPROVED" },
                                }))
                              }
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] border ${
                                current.status === "APPROVED"
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "border-border text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [field.id]: { ...current, status: "REJECTED" },
                                }))
                              }
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] border ${
                                current.status === "REJECTED"
                                  ? "bg-rose-600 text-white border-rose-600"
                                  : "border-border text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={current.value}
                          onChange={(e) =>
                            setDraftEdits((prev) => ({
                              ...prev,
                              [field.id]: { value: e.target.value, status: "EDITED" },
                            }))
                          }
                          aria-label={`Value for ${field.fieldKey}`}
                          className="w-full rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                        />

                        {field.evidenceSnippet && (
                          <p className="text-[11px] text-muted-foreground italic border-l-2 border-emerald-500/40 pl-2">
                            Evidence: &ldquo;{field.evidenceSnippet}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Processing History */}
              {detail.jobs && detail.jobs.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5 mb-2">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    Recent Processing Jobs
                  </h4>
                  <div className="space-y-1.5">
                    {detail.jobs.map((job) => (
                      <div
                        key={job.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="font-mono text-muted-foreground">
                          {job.id.slice(-8)} • {job.status}
                        </span>
                        <span className="text-muted-foreground">
                          {new Date(job.createdAt).toLocaleString()}
                          {job.errorMessage ? ` — ${formatFriendlyDocumentError(job.errorMessage)}` : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
