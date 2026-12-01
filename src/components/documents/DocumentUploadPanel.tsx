"use client";

import { useRef, useState } from "react";
import { UploadCloud, ShieldAlert, Loader2, FileCheck2 } from "lucide-react";
import { formatFileSize } from "./types";

interface DocumentUploadPanelProps {
  usedQuotaBytes: number;
  maxQuotaBytes: number;
  maxFileBytes: number;
  onUploaded: (documentIds: string[]) => Promise<void> | void;
}

export default function DocumentUploadPanel({
  usedQuotaBytes,
  maxQuotaBytes,
  maxFileBytes,
  onUploaded,
}: DocumentUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [autoProcess, setAutoProcess] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const quotaPct = maxQuotaBytes > 0 ? Math.min(100, Math.round((usedQuotaBytes / maxQuotaBytes) * 100)) : 0;

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    setErrorMessage(null);
    setStatusMessage(null);
    setUploading(true);

    try {
      const formData = new FormData();
      const files = Array.from(fileList);
      for (const file of files) {
        formData.append("files", file);
      }

      const res = await fetch(
        `/api/documents?process=${autoProcess ? "true" : "false"}`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await res.json();

      if (!res.ok) {
        const failedDetails = Array.isArray(data.errors) && data.errors.length > 0
          ? data.errors.map((e: { fileName: string; error?: string; message?: string }) => `${e.fileName}: ${e.error || e.message || "Validation failed"}`).join(" | ")
          : data.error || "Upload failed.";
        setErrorMessage(failedDetails);
        return;
      }

      const createdIds: string[] = Array.isArray(data.documents)
        ? data.documents.map((d: { id: string }) => d.id)
        : [];

      const warningText =
        Array.isArray(data.errors) && data.errors.length > 0
          ? ` Partial warnings: ${data.errors.map((e: { fileName: string; error?: string; message?: string }) => `${e.fileName} (${e.error || e.message || "Warning"})`).join(", ")}`
          : "";

      setStatusMessage(
        `${createdIds.length} document${createdIds.length === 1 ? "" : "s"} stored privately${
          autoProcess ? " and processed" : ""
        }.${warningText}`
      );

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await onUploaded(createdIds);
    } catch {
      setErrorMessage("Network error while uploading document.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Upload Supporting Documents
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Supports PDF, DOCX, TXT, PNG, JPEG, and WEBP up to {formatFileSize(maxFileBytes)} per file.
          </p>
        </div>
        <div className="text-right min-w-[180px]">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
            <span>Private Storage Quota</span>
            <span className="font-medium text-foreground">
              {formatFileSize(usedQuotaBytes)} / {formatFileSize(maxQuotaBytes)}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging
            ? "border-emerald-500 bg-emerald-500/10"
            : "border-border hover:border-emerald-500/60 bg-muted/20"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
        />

        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <UploadCloud className="h-5 w-5" />}
        </div>
        <p className="mt-3 text-sm font-medium text-foreground">
          {uploading ? "Validating signatures and uploading privately..." : "Drag & drop one or more documents here"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Magic-byte, structural integrity, dimension, and page-limit checks run before saving outside web root.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            Choose Files
          </button>
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={autoProcess}
              onChange={(e) => setAutoProcess(e.target.checked)}
              className="rounded border-border text-emerald-600 focus:ring-emerald-500"
            />
            Extract & analyze automatically on upload
          </label>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>AI-Assisted Notice:</strong> Uploaded files are validated structurally, not scanned by an external antivirus engine. All extracted fields require human verification before exporting or applying to forms.
        </span>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          <FileCheck2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}
    </div>
  );
}
