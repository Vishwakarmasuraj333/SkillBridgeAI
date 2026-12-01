"use client";

import { useState } from "react";
import {
  Wand2,
  Save,
  CheckCheck,
  Download,
  FileJson,
  AlertTriangle,
  RotateCcw,
  Trash2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import {
  stringifyFieldValue,
  type DocumentRecordDto,
  type FormDraftDto,
  type FormTemplateDto,
} from "./types";

interface SmartFormAssistantProps {
  documents: DocumentRecordDto[];
  templates: FormTemplateDto[];
  drafts: FormDraftDto[];
  onDraftsChanged: () => Promise<void> | void;
}

export default function SmartFormAssistant({
  documents,
  templates,
  drafts,
  onDraftsChanged,
}: SmartFormAssistantProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templates[0]?.id || "resume-profile"
  );
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [trustedDocId, setTrustedDocId] = useState<string>("");
  const [draftTitle, setDraftTitle] = useState("");
  const [activeDraft, setActiveDraft] = useState<FormDraftDto | null>(null);
  const [workingValues, setWorkingValues] = useState<Record<string, unknown>>({});
  const [manuallyEditedKeys, setManuallyEditedKeys] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportModalFormat, setExportModalFormat] = useState<"json" | "pdf" | null>(null);

  function loadDraftIntoEditor(draft: FormDraftDto) {
    setActiveDraft(draft);
    setWorkingValues(draft.fieldValues || {});
    const manualSet = new Set<string>();
    for (const [key, meta] of Object.entries(draft.fieldMetadata || {})) {
      if (meta?.manuallyEdited) manualSet.add(key);
    }
    setManuallyEditedKeys(manualSet);
    setValidationErrors({});
    setBanner(null);
    setErrorMsg(null);
  }

  function toggleSourceDocument(docId: string) {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  }

  async function handleGenerateDraft() {
    setCreating(true);
    setErrorMsg(null);
    setBanner(null);

    try {
      const res = await fetch("/api/form-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: selectedTemplateId,
          title: draftTitle.trim() || undefined,
          documentIds: selectedDocIds,
          trustedDocumentId: trustedDocId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to map documents to template.");
        return;
      }

      loadDraftIntoEditor(data.draft);
      setValidationErrors(data.mappingSummary?.validationErrors || {});
      setBanner(
        `Mapped ${selectedDocIds.length} source document(s). Conflicts detected: ${
          data.mappingSummary?.conflictsDetected ?? 0
        }. Review every field carefully.`
      );
      await onDraftsChanged();
    } catch {
      setErrorMsg("Network error creating form draft.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveDraft(resetKeys: string[] = []) {
    if (!activeDraft) return;
    setSaving(true);
    setErrorMsg(null);
    setBanner(null);

    try {
      const res = await fetch(`/api/form-drafts/${activeDraft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fieldValues: workingValues,
          manuallyEditedKeys: Array.from(manuallyEditedKeys),
          resetFieldKeys: resetKeys,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save form draft.");
        return;
      }

      loadDraftIntoEditor(data.draft);
      setValidationErrors(data.mappingSummary?.validationErrors || {});
      setBanner("Form draft saved securely.");
      await onDraftsChanged();
    } catch {
      setErrorMsg("Network error saving form draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handleValidateDraft() {
    if (!activeDraft) return;
    setValidating(true);
    setErrorMsg(null);
    setBanner(null);

    try {
      // Save latest working values first, then run server validation
      await fetch(`/api/form-drafts/${activeDraft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fieldValues: workingValues,
          manuallyEditedKeys: Array.from(manuallyEditedKeys),
        }),
      });

      const res = await fetch(`/api/form-drafts/${activeDraft.id}/validate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Validation request failed.");
        return;
      }
      if (data.draft) {
        loadDraftIntoEditor(data.draft);
      }
      setValidationErrors(data.validationErrors || {});
      setBanner(
        data.valid
          ? "All required fields validated cleanly. Ready for confirmed export."
          : `Validation found ${Object.keys(data.validationErrors || {}).length} issue(s) to resolve before export.`
      );
      await onDraftsChanged();
    } catch {
      setErrorMsg("Network error validating draft.");
    } finally {
      setValidating(false);
    }
  }

  async function handleDeleteDraft(draftId: string) {
    try {
      const res = await fetch(`/api/form-drafts/${draftId}`, { method: "DELETE" });
      if (res.ok) {
        if (activeDraft?.id === draftId) setActiveDraft(null);
        await onDraftsChanged();
      }
    } catch {
      setErrorMsg("Failed to delete draft.");
    }
  }

  function confirmAndDownload() {
    if (!activeDraft || !exportModalFormat) return;
    const url = `/api/form-drafts/${activeDraft.id}/export?format=${exportModalFormat}&confirmed=1`;
    window.open(url, "_blank", "noopener,noreferrer");
    setExportModalFormat(null);
  }

  const readyDocs = documents.filter(
    (d) => d.status === "NEEDS_REVIEW" || d.status === "COMPLETED"
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Configuration + Saved Drafts Sidebar */}
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-foreground">
            1. Configure Smart Form Mapping
          </h3>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Target Form Template
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.fieldsSchema.length} fields)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-foreground">
              Draft Title (optional)
            </label>
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="e.g. Senior Backend Application Draft"
              className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-foreground block">
              Source Documents ({selectedDocIds.length} selected)
            </label>
            {readyDocs.length === 0 ? (
              <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border p-3">
                Process at least one document in Tab 1 to populate fields from extracted data.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {readyDocs.map((doc) => (
                  <label
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-2.5 py-2 text-xs cursor-pointer hover:bg-muted/40"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={selectedDocIds.includes(doc.id)}
                        onChange={() => toggleSourceDocument(doc.id)}
                        className="rounded border-border text-emerald-600"
                      />
                      <span className="truncate text-foreground">{doc.originalFileName}</span>
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {doc.status}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {selectedDocIds.length > 1 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground">
                Preferred Source on Conflict
              </label>
              <select
                value={trustedDocId}
                onChange={(e) => setTrustedDocId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground"
              >
                <option value="">Prefer human-reviewed fields automatically</option>
                {readyDocs
                  .filter((d) => selectedDocIds.includes(d.id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      Trust {d.originalFileName}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <button
            type="button"
            disabled={creating}
            onClick={handleGenerateDraft}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            Map Extracted Data to Form Draft
          </button>
        </div>

        {/* Saved Drafts List */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Saved Form Drafts ({drafts.length})
          </h3>
          {drafts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No saved drafts yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {drafts.map((d) => (
                <div
                  key={d.id}
                  onClick={() => loadDraftIntoEditor(d)}
                  className={`rounded-lg border p-2.5 cursor-pointer transition-colors ${
                    activeDraft?.id === d.id
                      ? "border-emerald-500 bg-emerald-500/5"
                      : "border-border hover:border-emerald-500/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {d.template?.name} • {d.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteDraft(d.id);
                      }}
                      aria-label={`Delete draft ${d.title}`}
                      className="rounded p-1 text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Draft Editor & Export */}
      <div className="lg:col-span-8">
        {!activeDraft ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center space-y-2">
            <Wand2 className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">
              Select a saved draft or generate a new smart form mapping
            </p>
            <p className="text-xs text-muted-foreground">
              Values are mapped with explicit provenance, multi-document conflict warnings, and manual edit locking.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {activeDraft.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Template: {activeDraft.template.name} • Status:{" "}
                  <span className="font-semibold text-foreground">{activeDraft.status}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={validating}
                  onClick={handleValidateDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                >
                  {validating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCheck className="h-3.5 w-3.5" />}
                  Validate Form
                </button>
                <button
                  type="button"
                  onClick={() => setExportModalFormat("json")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => setExportModalFormat("pdf")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PDF
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            {banner && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                {banner}
              </div>
            )}

            <div className="space-y-4">
              {activeDraft.template.fieldsSchema.map((field) => {
                const meta = activeDraft.fieldMetadata?.[field.key];
                const rawVal = workingValues[field.key];
                const valStr = stringifyFieldValue(rawVal);
                const err = validationErrors[field.key] || meta?.validationError;
                const isEdited = manuallyEditedKeys.has(field.key);
                const conflicts = meta?.conflicts || [];

                return (
                  <div
                    key={field.key}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      err
                        ? "border-rose-500/50 bg-rose-500/5"
                        : conflicts.length > 0
                        ? "border-amber-500/50 bg-amber-500/5"
                        : "border-border bg-background/40"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-foreground">
                        {field.label}
                        {field.required && <span className="text-rose-500 ml-1">*</span>}
                      </label>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {meta?.sourceDocumentName && (
                          <span className="rounded bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-700 dark:text-cyan-300">
                            {meta.sourceDocumentName}
                            {meta.pageNumber ? ` p.${meta.pageNumber}` : ""}
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            isEdited
                              ? "bg-teal-500/15 text-teal-700 dark:text-teal-300"
                              : meta?.approvalState === "SUGGESTED" || meta?.approvalState === "APPROVED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {isEdited ? "MANUALLY EDITED (LOCKED)" : meta?.approvalState || "MISSING"}
                        </span>

                        {isEdited && meta?.suggestedValue !== null && meta?.suggestedValue !== undefined && (
                          <button
                            type="button"
                            onClick={() => {
                              setManuallyEditedKeys((prev) => {
                                const next = new Set(prev);
                                next.delete(field.key);
                                return next;
                              });
                              setWorkingValues((prev) => ({
                                ...prev,
                                [field.key]: meta.suggestedValue,
                              }));
                            }}
                            className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                          >
                            <RotateCcw className="h-2.5 w-2.5" />
                            Reset
                          </button>
                        )}
                      </div>
                    </div>

                    {field.type === "textarea" ? (
                      <textarea
                        rows={3}
                        value={valStr}
                        placeholder={field.placeholder}
                        onChange={(e) => {
                          setManuallyEditedKeys((prev) => new Set(prev).add(field.key));
                          setWorkingValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }));
                        }}
                        className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                      />
                    ) : (
                      <input
                        type={field.type === "number" ? "number" : "text"}
                        value={valStr}
                        placeholder={field.placeholder}
                        onChange={(e) => {
                          const nextVal =
                            field.type === "list"
                              ? e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              : e.target.value;
                          setManuallyEditedKeys((prev) => new Set(prev).add(field.key));
                          setWorkingValues((prev) => ({
                            ...prev,
                            [field.key]: nextVal,
                          }));
                        }}
                        className="w-full rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:border-emerald-500 focus:outline-none"
                      />
                    )}

                    {err && (
                      <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        {err}
                      </p>
                    )}

                    {meta?.evidenceSnippet && (
                      <p className="text-[11px] text-muted-foreground italic">
                        Source snippet: &ldquo;{meta.evidenceSnippet}&rdquo;
                      </p>
                    )}

                    {conflicts.length > 1 && (
                      <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Conflicting values detected across uploaded documents:
                        </p>
                        <div className="space-y-1">
                          {conflicts.map((c, idx) => (
                            <div
                              key={`${c.documentId}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-card/80 rounded px-2 py-1"
                            >
                              <span className="text-foreground">
                                <strong>{c.documentName}:</strong> {stringifyFieldValue(c.value)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setManuallyEditedKeys((prev) => new Set(prev).add(field.key));
                                  setWorkingValues((prev) => ({
                                    ...prev,
                                    [field.key]: c.value,
                                  }));
                                }}
                                className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-700"
                              >
                                Use This Value
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal before Export */}
      {exportModalFormat && activeDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-emerald-600">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-base font-semibold text-foreground">
                Confirm Form Export ({exportModalFormat.toUpperCase()})
              </h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              You are about to export <strong>{activeDraft.title}</strong> ({activeDraft.template.name}) after AI-assisted extraction. Please confirm that you have personally reviewed all required fields and resolved any document conflicts.
            </p>
            {Object.keys(validationErrors).length > 0 && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                Warning: {Object.keys(validationErrors).length} field(s) currently have validation issues. Run &ldquo;Validate Form&rdquo; before exporting.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExportModalFormat(null)}
                className="rounded-lg border border-border px-3.5 py-2 text-xs font-medium text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndDownload}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                I Confirm — Download {exportModalFormat.toUpperCase()}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
