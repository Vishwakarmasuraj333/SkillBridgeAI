"use client";

import { useCallback, useEffect, useState } from "react";
import { FileSearch, Wand2, History, Loader2 } from "lucide-react";
import DocumentUploadPanel from "./DocumentUploadPanel";
import DocumentReviewWorkspace from "./DocumentReviewWorkspace";
import SmartFormAssistant from "./SmartFormAssistant";
import type { DocumentRecordDto, FormDraftDto, FormTemplateDto } from "./types";

export default function DocumentAssistantWorkspace() {
  const [activeTab, setActiveTab] = useState<"documents" | "forms" | "history">("documents");
  const [documents, setDocuments] = useState<DocumentRecordDto[]>([]);
  const [templates, setTemplates] = useState<FormTemplateDto[]>([]);
  const [drafts, setDrafts] = useState<FormDraftDto[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [quota, setQuota] = useState({
    usedBytes: 0,
    maxQuotaBytes: 100 * 1024 * 1024,
    maxFileBytes: 15 * 1024 * 1024,
  });
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [docsRes, tplRes, draftsRes] = await Promise.all([
        fetch("/api/documents?limit=50"),
        fetch("/api/form-templates"),
        fetch("/api/form-drafts"),
      ]);

      if (docsRes.ok) {
        const docsJson = await docsRes.json();
        const list: DocumentRecordDto[] = docsJson.documents || [];
        setDocuments(list);
        if (docsJson.quota) {
          setQuota({
            usedBytes: Number(docsJson.quota.usedBytes ?? 0),
            maxQuotaBytes: Number(
              docsJson.quota.maxQuotaBytes ??
                docsJson.quota.maxUserQuotaBytes ??
                50 * 1024 * 1024
            ),
            maxFileBytes: Number(docsJson.quota.maxFileBytes ?? 10 * 1024 * 1024),
          });
        }
        setSelectedDocId((prev) =>
          prev && list.some((d) => d.id === prev) ? prev : list[0]?.id ?? null
        );
      }

      if (tplRes.ok) {
        const tplJson = await tplRes.json();
        setTemplates(tplJson.templates || []);
      }

      if (draftsRes.ok) {
        const draftsJson = await draftsRes.json();
        setDrafts(draftsJson.drafts || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <FileSearch className="h-5 w-5 text-emerald-600" />
            AI Document Understanding & Smart Form Filling
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Upload PDFs, Word documents, text files, or scanned images to extract structured fields with evidence, resolve cross-document conflicts, and fill validated form templates.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-card p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("documents")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "documents"
                ? "bg-emerald-600 text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileSearch className="h-3.5 w-3.5" />
            1. Upload & Review ({documents.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("forms")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "forms"
                ? "bg-emerald-600 text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            2. Smart Form Mapping ({drafts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === "history"
                ? "bg-emerald-600 text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            3. History
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-card p-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading Document Assistant workspace...
        </div>
      ) : activeTab === "documents" ? (
        <div className="space-y-5">
          <DocumentUploadPanel
            usedQuotaBytes={quota.usedBytes}
            maxQuotaBytes={quota.maxQuotaBytes}
            maxFileBytes={quota.maxFileBytes}
            onUploaded={async (createdIds) => {
              await loadAll();
              if (createdIds[0]) setSelectedDocId(createdIds[0]);
            }}
          />

          <DocumentReviewWorkspace
            documents={documents}
            selectedDocId={selectedDocId}
            onSelectDoc={setSelectedDocId}
            onRefreshList={loadAll}
          />
        </div>
      ) : activeTab === "forms" ? (
        <SmartFormAssistant
          documents={documents}
          templates={templates}
          drafts={drafts}
          onDraftsChanged={loadAll}
        />
      ) : (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-semibold text-foreground">
            Document & Draft Audit History
          </h2>
          {documents.length === 0 && drafts.length === 0 ? (
            <p className="text-xs text-muted-foreground">No history recorded yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Processed Documents
                </h3>
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-lg border border-border p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground truncate">
                        {doc.originalFileName}
                      </span>
                      <span className="rounded bg-muted px-2 py-0.5 text-[10px]">
                        {doc.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Method: {doc.extractionMethod || "N/A"} • Outcome:{" "}
                      {doc.extractionOutcome || "UPLOADED"} • Updated:{" "}
                      {new Date(doc.updatedAt).toLocaleString()}
                    </p>
                    {doc.retentionExpiresAt && (
                      <p className="text-[10px] text-muted-foreground">
                        Retention until: {new Date(doc.retentionExpiresAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Saved Form Drafts
                </h3>
                {drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-lg border border-border p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground truncate">
                        {draft.title}
                      </span>
                      <span className="rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px]">
                        {draft.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Template: {draft.template?.name} • Updated:{" "}
                      {new Date(draft.updatedAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
