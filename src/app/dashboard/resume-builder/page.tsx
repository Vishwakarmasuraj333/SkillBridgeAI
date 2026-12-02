"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  Sparkles,
  Plus,
  Trash2,
  Edit,
  Calendar,
  Cpu,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
  X,
  FileJson,
  LayoutTemplate,
  Download,
} from "lucide-react";
import Link from "next/link";
import UpgradeModal from "@/components/dashboard/UpgradeModal";
import { templatesListRegistry } from "@/lib/resume-templates/template-registry";
import { parseAndNormalizeResumeJson } from "@/lib/resume-normalizer";

function ResumeBuilderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialResumeId = searchParams.get("resumeId");

  interface BuilderDoc {
    id: string;
    title: string;
    templateId: string;
    templateType: string;
    updatedAt: string;
  }
  interface UploadedResume {
    id: string;
    filename: string;
    title?: string;
    fileName?: string;
  }

  const [documents, setDocuments] = useState<BuilderDoc[]>([]);
  const [resumes, setResumes] = useState<UploadedResume[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Creation modals
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("executive-dark-banner");
  const [customTitle, setCustomTitle] = useState("");
  const [jsonImportText, setJsonImportText] = useState("");
  const [createMode, setCreateMode] = useState<"starter" | "upload" | "json">("starter");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [docsRes, resumesRes] = await Promise.all([
          fetch("/api/resume-builder"),
          fetch("/api/resumes"),
        ]);
        const docsData = (await docsRes.json()) as { documents?: BuilderDoc[] };
        const resumesData = (await resumesRes.json()) as { resumes?: UploadedResume[] };
        if (!active) return;
        if (docsRes.ok) setDocuments(docsData.documents || []);
        if (resumesRes.ok) {
          const list = resumesData.resumes || [];
          setResumes(list);
          if (list[0]?.id) setSelectedResumeId(list[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch builder data:", err);
        if (active) setError("Failed to load dashboard data.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleGenerateResume = async (resumeId: string) => {
    setGenerating(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/resume-builder/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId }),
      });
      const data = (await res.json()) as { error?: string; document?: { id: string } };
      if (!res.ok || !data.document) {
        throw new Error(data.error || "Failed to generate professional resume.");
      }

      setSuccess("Professional resume generated successfully!");
      router.push(`/dashboard/resume-builder/${data.document.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "AI generation failed.");
    } finally {
      setGenerating(false);
      setShowCreateModal(false);
    }
  };

  const handleCreateStarterOrJson = async () => {
    setError("");
    setSuccess("");

    let parsedJsonData: Record<string, unknown> | undefined;
    if (createMode === "json") {
      const validation = parseAndNormalizeResumeJson(jsonImportText);
      if (!validation.ok) {
        setError(validation.error);
        return;
      }
      parsedJsonData = validation.data as unknown as Record<string, unknown>;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/resume-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: customTitle.trim() || undefined,
          templateId: selectedTemplateId,
          structuredData: parsedJsonData,
        }),
      });
      const data = (await res.json()) as { error?: string; document?: { id: string } };
      if (!res.ok || !data.document) {
        throw new Error(data.error || "Failed to create resume document.");
      }
      router.push(`/dashboard/resume-builder/${data.document.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create resume.");
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (initialResumeId && resumes.length > 0 && !generating) {
      const match = resumes.find((r) => r.id === initialResumeId);
      if (match) {
        void fetch("/api/resume-builder/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resumeId: initialResumeId }),
        })
          .then((r) => r.json())
          .then((data: { document?: { id: string } }) => {
            if (data.document?.id) {
              router.push(`/dashboard/resume-builder/${data.document.id}`);
            }
          })
          .catch(() => null);
      }
    }
  }, [initialResumeId, resumes, generating, router]);

  const handleDeleteDoc = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/resume-builder/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSuccess("Document deleted successfully.");
        setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      } else {
        const data = await res.json();
        throw new Error(data.error || "Failed to delete document.");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete document.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleQuickDownload = async (doc: BuilderDoc) => {
    if (downloadingId) return;
    setDownloadingId(doc.id);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/resume-builder/${doc.id}/download`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.message || "Failed to download PDF.");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("content-disposition");
      const match = disposition && /filename="([^"]+)"/.exec(disposition);
      a.download = match?.[1] || `${doc.title.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setSuccess(`Downloaded PDF for "${doc.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF download failed.");
    } finally {
      setDownloadingId(null);
    }
  };

  if (loading || generating) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Loader2 className="h-10 w-10 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">
          {generating
            ? "Preparing structured resume and template layout..."
            : "Loading resume documents..."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 text-foreground transition-colors duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Resume Builder</h1>
          <p className="text-muted-foreground mt-1">
            Build, customize, import JSON, switch between 55+ professional templates, and export clean A4 PDFs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCreateMode("starter");
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md shadow-primary/20 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Resume</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateMode("json");
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-border bg-card hover:bg-secondary transition-all cursor-pointer"
          >
            <FileJson className="h-4 w-4 text-primary" />
            <span>Import JSON</span>
          </button>

          {resumes.length === 0 && (
            <Link
              href="/dashboard/resume-upload"
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-border bg-card hover:bg-secondary transition-all"
            >
              <span>Upload Raw Resume</span>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-sm text-destructive items-start animate-zoom-in">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 flex gap-3 text-sm text-emerald-500 dark:text-emerald-400 items-start animate-zoom-in">
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-card border border-border flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">Saved Resumes</p>
            <p className="text-2xl font-bold">{documents.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500 shrink-0">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-border flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground">Templates Library</p>
            <p className="text-xl font-bold">{templatesListRegistry.length} Designs</p>
            <p className="text-[10px] text-emerald-500 font-medium">
              Multi-layout A4 PDF &amp; JSON export enabled
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0">
            <LayoutTemplate className="h-5 w-5" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-gradient-to-br from-primary/10 to-emerald-500/5 border border-primary/20 flex flex-col justify-center">
          <p className="text-xs font-bold text-primary flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Editorial + ATS Layouts Ready</span>
          </p>
          <p className="text-[10px] text-muted-foreground mt-1 leading-normal">
            Includes Dark Banner, Warm Editorial, Left-Rail, Expertise Grid, Split Sidebar, and Developer Terminal PDFs.
          </p>
        </div>
      </div>

      {/* Documents Grid */}
      {documents.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-border bg-card text-center flex flex-col items-center justify-center space-y-4 shadow-sm animate-zoom-in">
          <div className="p-4 rounded-full bg-primary/10 text-primary">
            <Cpu className="h-8 w-8 animate-pulse" />
          </div>
          <h3 className="text-lg font-bold">Build your first professional resume</h3>
          <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
            Start from a pre-structured editorial template, import clean Resume JSON, or convert one of your uploaded resumes using SkillBridge AI.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCreateMode("starter");
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md cursor-pointer"
            >
              <span>Create Starter Resume</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateMode("json");
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-secondary transition-all cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5 text-primary" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {documents.map((doc) => {
            const needsUpgrade = false;
            return (
              <div
                key={doc.id}
                className="group rounded-2xl border border-border bg-card hover:border-primary/20 transition-all overflow-hidden flex flex-col justify-between shadow-md"
              >
                <div className="p-5 space-y-4">
                  <div className="flex justify-between items-start">
                    <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                        doc.templateType === "PREMIUM"
                          ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                          : "bg-zinc-500/10 text-zinc-500 border-border"
                      }`}
                    >
                      {doc.templateType} TEMPLATE
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-sm text-foreground truncate group-hover:text-primary transition-colors">
                      {doc.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 font-mono">
                      Template: {doc.templateId}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1 text-[10px] text-muted-foreground">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>Saved: {new Date(doc.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-border bg-secondary/35 dark:bg-black/10 flex gap-2 justify-between items-center">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      disabled={deletingId === doc.id}
                      className="p-2 rounded-lg border border-border text-muted-foreground hover:text-red-400 hover:bg-red-500/5 cursor-pointer disabled:opacity-50"
                      title="Delete document"
                    >
                      {deletingId === doc.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickDownload(doc)}
                      disabled={downloadingId === doc.id}
                      className="p-2 rounded-lg border border-border text-muted-foreground hover:text-primary hover:bg-primary/5 cursor-pointer disabled:opacity-50"
                      title="Download PDF"
                    >
                      {downloadingId === doc.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="flex gap-2">
                    {needsUpgrade ? (
                      <button
                        type="button"
                        onClick={() => setShowUpgradeModal(true)}
                        className="px-3 py-2 text-xs font-bold bg-amber-600 text-white rounded-lg hover:bg-amber-700 flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>Unlock Edit</span>
                      </button>
                    ) : (
                      <Link
                        href={`/dashboard/resume-builder/${doc.id}`}
                        className="px-3.5 py-2 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 flex items-center gap-1 cursor-pointer transition-all"
                      >
                        <Edit className="h-3.5 w-3.5" />
                        <span>Edit &amp; Export</span>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Creation Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          />
          <div className="relative bg-card border border-border rounded-2xl max-w-lg w-full p-6 shadow-2xl overflow-hidden flex flex-col text-left animate-zoom-in text-foreground">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-primary" />
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Cpu className="h-4 w-4 text-primary" />
                <span>Create Professional Resume</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mode Tabs */}
            <div className="flex gap-1.5 p-1 rounded-xl bg-secondary/50 border border-border mb-4">
              {[
                { id: "starter" as const, label: "Starter Template" },
                { id: "json" as const, label: "Import JSON" },
                ...(resumes.length > 0
                  ? [{ id: "upload" as const, label: "From Uploaded Resume" }]
                  : []),
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCreateMode(m.id)}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    createMode === m.id
                      ? "bg-card text-foreground shadow-sm border border-border"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {createMode === "upload" ? (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Select one of your uploaded resumes. SkillBridge AI will structure it into clean, editable JSON ready for any template.
                </p>

                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground block">
                    Select Resume
                  </label>
                  <select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    className="block w-full h-11 rounded-xl border border-input bg-background/50 px-4 text-xs focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary text-foreground"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title || r.fileName}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateResume(selectedResumeId)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md shadow-primary/20 cursor-pointer"
                >
                  <span>Generate Professional Resume</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground block">
                      Document Title (optional)
                    </label>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="e.g. Full-Stack Resume 2026"
                      className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-xs focus:border-primary focus:outline-none text-foreground"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground block">
                      Initial Template
                    </label>
                    <select
                      value={selectedTemplateId}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-xs focus:border-primary focus:outline-none text-foreground"
                    >
                      {templatesListRegistry.slice(0, 18).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {createMode === "json" && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground block">
                      Paste Resume JSON
                    </label>
                    <textarea
                      rows={7}
                      value={jsonImportText}
                      onChange={(e) => setJsonImportText(e.target.value)}
                      placeholder='{"personalInfo":{"fullName":"Alex Morgan","jobTitle":"Software Engineer"},"summary":"...","experience":[...],"skills":{"frontend":["React"]}}'
                      className="block w-full rounded-xl border border-input bg-background/50 p-3 font-mono text-[11px] focus:border-primary focus:outline-none text-foreground"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCreateStarterOrJson}
                  disabled={createMode === "json" && !jsonImportText.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md shadow-primary/20 cursor-pointer disabled:opacity-50"
                >
                  <span>
                    {createMode === "json" ? "Validate JSON & Open Editor" : "Create & Open Split Editor"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upgrade Modal */}
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}

export default function ResumeBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <Loader2 className="h-10 w-10 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Loading Resume Builder...</p>
        </div>
      }
    >
      <ResumeBuilderContent />
    </Suspense>
  );
}
