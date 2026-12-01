"use client";

import React, { useState, useEffect, use } from "react";
import { 
  ArrowLeft, 
  Save, 
  Download, 
  Sparkles, 
  Plus, 
  Trash2, 
  Check, 
  AlertCircle, 
  Loader2,
  X,
  Search
} from "lucide-react";
import Link from "next/link";
import UpgradeModal from "@/components/dashboard/UpgradeModal";
import { templatesList } from "@/components/resume-templates/templates";
import { templatesListRegistry, resolveTemplateConfig } from "@/lib/resume-templates/template-registry";
import {
  normalizeResumeData,
  parseAndNormalizeResumeJson,
  type NormalizedResumeData,
} from "@/lib/resume-normalizer";
import { generateClientResumePdf } from "@/lib/pdf/client-resume-pdf";

interface BuilderDocumentRecord {
  id: string;
  title: string;
  templateId: string;
  templateType: string;
  structuredData: unknown;
}

export default function ResumeEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  // Data States
  const [resumeDocument, setResumeDocument] = useState<BuilderDocumentRecord | null>(null);
  const [structuredData, setStructuredData] = useState<NormalizedResumeData | null>(null);
  const [templateId, setTemplateId] = useState("ats-classic");
  const [jsonEditorText, setJsonEditorText] = useState("");
  const [jsonCopied, setJsonCopied] = useState(false);

  // Loading/Processing states
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [improving, setImproving] = useState(false);

  // Status/Alerts
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Modals
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showImproveModal, setShowImproveModal] = useState(false);

  // Advanced AI Rewrite Options
  const [targetRole, setTargetRole] = useState("Frontend Developer");
  const [improveStyle, setImproveStyle] = useState("ATS Friendly");
  const [makeOnePage, setMakeOnePage] = useState(true);

  // Navigation track
  const [activeEditorTab, setActiveEditorTab] = useState("personalInfo");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const docRes = await fetch(`/api/resume-builder/${id}`);
        const docData = (await docRes.json()) as {
          document?: BuilderDocumentRecord;
          error?: string;
        };
        if (!active) return;
        if (docRes.ok && docData.document) {
          setResumeDocument(docData.document);
          setTemplateId(resolveTemplateConfig(docData.document.templateId).id);
          const norm = normalizeResumeData(docData.document.structuredData);
          setStructuredData(norm);
          setJsonEditorText(JSON.stringify(norm, null, 2));
        } else {
          throw new Error(docData.error || "Failed to load document.");
        }
      } catch (err: unknown) {
        console.error(err);
        if (active) setError(err instanceof Error ? err.message : "Failed to retrieve document details.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const isPremiumUser = true;

  // Editor modification updates
  const handleUpdateField = (
    section: "personalInfo",
    field: keyof NormalizedResumeData["personalInfo"],
    value: string
  ) => {
    setStructuredData((prev) =>
      prev
        ? {
            ...prev,
            [section]: {
              ...prev[section],
              [field]: value,
            },
          }
        : prev
    );
  };

  type ArraySection = "experience" | "projects" | "education";

  const handleUpdateArrayField = (
    section: ArraySection,
    index: number,
    field: string,
    value: unknown
  ) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const updatedArray = [...prev[section]] as Array<Record<string, unknown>>;
      updatedArray[index] = {
        ...updatedArray[index],
        [field]: value,
      };
      return {
        ...prev,
        [section]: updatedArray,
      } as NormalizedResumeData;
    });
  };

  const handleAddArrayItem = (section: ArraySection | "certifications" | "achievements", newItemTemplate: unknown) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const current = prev[section] as unknown[];
      return {
        ...prev,
        [section]: [...(current || []), newItemTemplate],
      } as NormalizedResumeData;
    });
  };

  const handleRemoveArrayItem = (section: ArraySection | "certifications" | "achievements", index: number) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const current = prev[section] as unknown[];
      return {
        ...prev,
        [section]: current.filter((_, i) => i !== index),
      } as NormalizedResumeData;
    });
  };

  // Bullet items additions
  const handleAddBullet = (section: "experience" | "projects", itemIdx: number) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const items = prev[section].map((item, idx) =>
        idx === itemIdx
          ? { ...item, bullets: [...(item.bullets || []), "New achievement bullet point..."] }
          : item
      );
      return { ...prev, [section]: items } as NormalizedResumeData;
    });
  };

  const handleUpdateBullet = (
    section: "experience" | "projects",
    itemIdx: number,
    bulletIdx: number,
    value: string
  ) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const items = prev[section].map((item, idx) => {
        if (idx !== itemIdx) return item;
        const bullets = [...item.bullets];
        bullets[bulletIdx] = value;
        return { ...item, bullets };
      });
      return { ...prev, [section]: items } as NormalizedResumeData;
    });
  };

  const handleRemoveBullet = (
    section: "experience" | "projects",
    itemIdx: number,
    bulletIdx: number
  ) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const items = prev[section].map((item, idx) =>
        idx === itemIdx
          ? { ...item, bullets: item.bullets.filter((_, i) => i !== bulletIdx) }
          : item
      );
      return { ...prev, [section]: items } as NormalizedResumeData;
    });
  };

  type SkillCategory = keyof NormalizedResumeData["skills"];

  // Skill items edits
  const handleAddSkill = (category: SkillCategory) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const skills = { ...prev.skills };
      skills[category] = [...(skills[category] || []), "New Skill"];
      return { ...prev, skills };
    });
  };

  const handleUpdateSkill = (category: SkillCategory, idx: number, value: string) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const skills = { ...prev.skills };
      const categoryArray = [...skills[category]];
      categoryArray[idx] = value;
      skills[category] = categoryArray;
      return { ...prev, skills };
    });
  };

  const handleRemoveSkill = (category: SkillCategory, idx: number) => {
    setStructuredData((prev) => {
      if (!prev) return prev;
      const skills = { ...prev.skills };
      skills[category] = skills[category].filter((_, i) => i !== idx);
      return { ...prev, skills };
    });
  };

  // Template change switcher
  const handleTemplateChange = (id: string) => {
    setTemplateId(id);
  };

  // Save updates to MySQL
  const handleSaveChanges = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/resume-builder/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          structuredData,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save updates.");
      }

      setSuccess("Changes saved successfully to database.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save document.");
    } finally {
      setSaving(false);
    }
  };

  // PDF download
  const handleDownloadPDF = async () => {
    if (!id) {
      setError("Save or generate resume first.");
      return;
    }
    console.error("[EXPORT_PDF_CLICK]", { documentId: id, templateId });
    setDownloading(true);
    setError("");
    setSuccess("");

    try {
      // First try to save the edits
      try {
        await fetch(`/api/resume-builder/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            templateId,
            structuredData,
          }),
        });
      } catch (saveError) {
        console.warn("[PDF_SAVE_BEFORE_DOWNLOAD_WARNING] Auto-saving failed, attempting download anyway:", saveError);
      }

      let downloaded = false;

      // 1. Try server API download via POST (sends active templateId & live structuredData directly)
      try {
        const res = await fetch(`/api/resume-builder/${id}/download`, {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            templateId,
            structuredData: normalizeResumeData(structuredData),
          }),
        });

        const contentType = res.headers.get("content-type") || "";

        if (res.ok && contentType.includes("application/pdf")) {
          const blob = await res.blob();
          if (blob && blob.size > 1000) {
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            const contentDisposition = res.headers.get("content-disposition");
            let filename = `skillbridge-resume-${Date.now()}.pdf`;
            if (contentDisposition) {
              const matches = /filename="([^"]+)"/.exec(contentDisposition);
              if (matches && matches[1]) {
                filename = matches[1];
              }
            }
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            downloaded = true;
          }
        } else {
          const text = await res.text().catch(() => "");
          console.error("[EXPORT_PDF_API_ERROR]", {
            status: res.status,
            contentType,
            textPreview: text.slice(0, 500),
          });
        }
      } catch (serverError) {
        console.error("[SERVER_PDF_REQUEST_FAILED]", serverError);
      }

      // 2. Fallback to client-side pdf-lib compiler if server download failed or returned invalid format
      if (!downloaded) {
        console.log("[CLIENT_PDF_FALLBACK] Initiating local browser compiler...");
        const normalizedData = normalizeResumeData(structuredData);
        const pdfBytes = await generateClientResumePdf({
          data: normalizedData,
          templateId,
        });

        const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
        if (blob.size < 1000) {
          throw new Error("Generated PDF is empty.");
        }

        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `skillbridge-resume-${Date.now()}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        downloaded = true;
      }

      setSuccess("PDF downloaded successfully.");
    } catch (err: unknown) {
      console.error("[EXPORT_PDF_FAILED]", err);
      setError("Unable to download PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  // Advanced AI Rewrite Trigger
  const handleImproveWithAI = async () => {
    setImproving(true);
    setError("");
    setSuccess("");
    setShowImproveModal(false);
    try {
      const res = await fetch(`/api/resume-builder/${id}/improve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole,
          style: improveStyle,
          onePage: makeOnePage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI improvement failed.");
      }

      setStructuredData(normalizeResumeData(data.document.structuredData));
      setSuccess("Resume rewritten successfully using Gemini!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "AI rewrite failed.");
    } finally {
      setImproving(false);
    }
  };

  if (loading || !structuredData) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Loader2 className="h-10 w-10 text-primary animate-spin" />
        <p className="text-sm text-muted-foreground">Loading split editor workspace...</p>
      </div>
    );
  }

  // Get active template renderer component
  const activeTemplate = templatesList.find(t => t.id === templateId) || templatesList[0];
  const TemplateComponent = activeTemplate.component;

  return (
    <div className="min-h-[90vh] lg:h-[90vh] flex flex-col -m-6 md:-m-10 text-foreground overflow-y-auto lg:overflow-hidden">
      
      {/* Editor Header Panel */}
      <header className="h-16 border-b border-border bg-card px-6 flex justify-between items-center shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/resume-builder"
            className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h2 className="font-bold text-sm leading-none truncate max-w-[200px]">{resumeDocument?.title || "Edit Resume"}</h2>
            <span className="text-[10px] font-mono text-muted-foreground mt-1 block">Template: {activeTemplate.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Template Switcher */}
          <div className="hidden sm:flex items-center gap-1.5 mr-2">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">Template:</span>
            <select
              value={templateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="h-9 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-semibold"
            >
              {templatesList.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setShowImproveModal(true)}
            disabled={improving || saving || downloading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            {improving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 animate-pulse" />}
            <span className="hidden md:inline">AI Rewrite</span>
          </button>

          <button
            onClick={handleSaveChanges}
            disabled={saving || improving || downloading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card text-foreground hover:bg-secondary font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">Save</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            disabled={downloading || improving || saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 font-bold text-xs shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            <span>{downloading ? "Preparing PDF..." : "Export PDF"}</span>
          </button>
        </div>
      </header>

      {/* Editor/Preview Main Body Split */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        
        {/* Left Side: Section Editors */}
        <div className="w-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-border flex flex-col bg-background lg:h-full">
          {/* Sub Navigation Section Tabs */}
          <div className="flex border-b border-border bg-card overflow-x-auto shrink-0 scrollbar-none">
            {[
              { id: "templates", label: "Templates" },
              { id: "personalInfo", label: "Contact" },
              { id: "summary", label: "Summary" },
              { id: "skills", label: "Skills" },
              { id: "experience", label: "Experience" },
              { id: "projects", label: "Projects" },
              { id: "education", label: "Education" },
              { id: "extras", label: "Additional" },
              { id: "json", label: "JSON" },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === "json" && structuredData) {
                    setJsonEditorText(JSON.stringify(normalizeResumeData(structuredData), null, 2));
                  }
                  setActiveEditorTab(tab.id);
                }}
                className={`px-4 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                  activeEditorTab === tab.id
                    ? "border-primary text-primary bg-primary/5"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Section Input Forms container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            
            {/* Status alerts inside editor */}
            {error && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2 animate-zoom-in">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {success && (
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-emerald-500 flex items-center gap-2 animate-zoom-in">
                <Check className="h-4 w-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}
            {downloading && (
              <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-3 text-xs text-blue-500 flex items-center gap-2 animate-zoom-in">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>Generating and compiling PDF... Please wait.</span>
              </div>
            )}

            {/* Templates Grid Tab */}
            {activeEditorTab === "templates" && (
              <div className="space-y-4 animate-zoom-in">
                <div>
                  <h3 className="text-sm font-bold border-b border-border pb-1">Choose Resume Layout</h3>
                  <p className="text-xs text-muted-foreground mt-1">Select one of our 50+ professional resume designs. All resume templates are currently free for portfolio/demo launch.</p>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search templates by name, role, or tag..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-9 pl-9 pr-4 rounded-xl border border-border bg-card text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
                  />
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                </div>

                {/* Category filters */}
                <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none shrink-0 border-b border-border/50">
                  {["All", "ATS Friendly", "Software Engineer", "Frontend Developer", "Full Stack", "Data", "Designer", "Executive", "Creative", "Minimal", "Corporate"].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1 text-[10px] font-extrabold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                        selectedCategory === cat
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-card text-muted-foreground border-border hover:text-foreground hover:bg-secondary"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {templatesList
                    .filter((t) => {
                      if (searchQuery) {
                        const q = searchQuery.toLowerCase();
                        const config = templatesListRegistry.find(c => c.id === t.id);
                        const matchesSearch = 
                          t.name.toLowerCase().includes(q) ||
                          t.category.toLowerCase().includes(q) ||
                          (config?.tags || []).some(tag => tag.toLowerCase().includes(q));
                        if (!matchesSearch) return false;
                      }

                      if (selectedCategory === "All") return true;
                      if (selectedCategory === "Full Stack") return t.category.includes("Full Stack");
                      if (selectedCategory === "Data") return t.category.includes("Data");
                      if (selectedCategory === "Designer") return t.category.includes("Designer") || t.category.includes("UI/UX");
                      return t.category.toLowerCase().includes(selectedCategory.toLowerCase());
                    })
                    .map((t) => {
                      const isActive = t.id === templateId;
                      let gradientBorder = "border-border hover:border-indigo-500/40";
                      const glowBg = "bg-card";
                      if (isActive) {
                        gradientBorder = "border-primary ring-2 ring-primary/20 bg-primary/[0.01]";
                      } else {
                        if (t.id === "developer-dark") {
                          gradientBorder = "border-border hover:border-emerald-500/40";
                        } else if (t.id === "tech-gradient") {
                          gradientBorder = "border-border hover:border-purple-500/40";
                        } else if (t.id === "creative-sidebar") {
                          gradientBorder = "border-border hover:border-pink-500/40";
                        } else if (t.id === "corporate-elite") {
                          gradientBorder = "border-border hover:border-blue-500/40";
                        }
                      }

                      return (
                        <div
                          key={t.id}
                          className={`group relative flex flex-col justify-between rounded-2xl border p-4 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg ${glowBg} ${gradientBorder} ${
                            isActive ? "shadow-md shadow-primary/5" : ""
                          }`}
                        >
                          <div>
                            {/* Mock design representation box */}
                            <div className="w-full h-24 rounded-xl mb-3 flex items-center justify-center relative overflow-hidden bg-secondary/20 border border-border shadow-inner">
                              {(() => {
                                const config = templatesListRegistry.find(c => c.id === t.id) || templatesListRegistry[0];
                                const palette = config.colorPalette;
                                const layout = config.layoutType;

                                // Colors mapping
                                const bgColors: Record<string, string> = {
                                  indigo: "bg-indigo-600", dark: "bg-indigo-500", emerald: "bg-emerald-600",
                                  violet: "bg-violet-600", slate: "bg-slate-600", amber: "bg-amber-600",
                                  crimson: "bg-red-600", teal: "bg-teal-600", navy: "bg-blue-800",
                                  purple: "bg-purple-600", orange: "bg-orange-600", green: "bg-green-600",
                                  minimal: "bg-zinc-950"
                                };
                                const primaryBg = bgColors[palette] || "bg-indigo-600";

                                if (layout === "dark-banner") {
                                  return (
                                    <div className="absolute inset-0 flex flex-col bg-white font-sans select-none">
                                      <div className="bg-zinc-900 px-2.5 py-2 flex flex-col gap-1">
                                        <div className="h-1.5 w-20 bg-white rounded-sm" />
                                        <div className="h-0.5 w-14 bg-zinc-400 rounded-sm" />
                                      </div>
                                      <div className="flex-1 p-2 space-y-1.5">
                                        <div className="h-1 w-1/3 bg-zinc-800 rounded-sm" />
                                        <div className="h-0.5 w-full bg-zinc-200 rounded-sm" />
                                        <div className="grid grid-cols-2 gap-1 pt-1">
                                          <div className="h-0.5 bg-zinc-300 rounded-sm" />
                                          <div className="h-0.5 bg-zinc-300 rounded-sm" />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "warm-editorial") {
                                  return (
                                    <div className="absolute inset-0 p-2 flex flex-col justify-between bg-[#eceae2] font-sans select-none">
                                      <div className="flex justify-between items-start">
                                        <div className="space-y-1">
                                          <div className="h-1.5 w-16 bg-zinc-900 rounded-sm" />
                                          <div className="h-0.5 w-12 bg-zinc-600 rounded-sm" />
                                        </div>
                                        <div className="h-5 w-5 rounded bg-zinc-800 text-[6px] text-[#eceae2] flex items-center justify-center font-bold">
                                          SB
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <div className="h-3 bg-zinc-800/10 rounded-sm" />
                                        <div className="h-3 bg-zinc-800/10 rounded-sm" />
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "left-label") {
                                  return (
                                    <div className="absolute inset-0 p-2 flex flex-col gap-1.5 bg-white font-sans select-none">
                                      <div className={`h-1.5 w-20 ${primaryBg} rounded-sm`} />
                                      <div className="grid grid-cols-3 gap-1.5 border-t border-zinc-200 pt-1">
                                        <div className={`h-1 w-8 ${primaryBg} opacity-75 rounded-sm`} />
                                        <div className="col-span-2 space-y-1">
                                          <div className="h-0.5 w-full bg-zinc-300 rounded-sm" />
                                          <div className="h-0.5 w-4/5 bg-zinc-200 rounded-sm" />
                                        </div>
                                      </div>
                                      <div className="grid grid-cols-3 gap-1.5 border-t border-zinc-200 pt-1">
                                        <div className={`h-1 w-8 ${primaryBg} opacity-75 rounded-sm`} />
                                        <div className="col-span-2 h-0.5 w-full bg-zinc-200 rounded-sm" />
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "ux-grid") {
                                  return (
                                    <div className="absolute inset-0 p-2 flex flex-col justify-between bg-white font-sans select-none">
                                      <div className="border-b border-zinc-300 pb-1">
                                        <div className={`h-1.5 w-20 ${primaryBg} rounded-sm`} />
                                      </div>
                                      <div className="grid grid-cols-3 gap-1">
                                        <div className="h-1 bg-zinc-200 rounded-sm" />
                                        <div className="h-1 bg-zinc-200 rounded-sm" />
                                        <div className="h-1 bg-zinc-200 rounded-sm" />
                                      </div>
                                      <div className="space-y-0.5">
                                        <div className="h-0.5 w-full bg-zinc-200 rounded-sm" />
                                        <div className="h-0.5 w-4/5 bg-zinc-200 rounded-sm" />
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "split-sidebar") {
                                  return (
                                    <div className="absolute inset-0 p-2 flex flex-col gap-1.5 bg-white font-sans select-none">
                                      <div className={`h-1.5 w-18 ${primaryBg} rounded-sm`} />
                                      <div className="flex-1 grid grid-cols-3 gap-1.5 border-t border-zinc-200 pt-1">
                                        <div className="border-r border-zinc-200 pr-1 space-y-1">
                                          <div className="h-0.5 w-full bg-zinc-300 rounded-sm" />
                                          <div className="h-0.5 w-3/4 bg-zinc-200 rounded-sm" />
                                        </div>
                                        <div className="col-span-2 space-y-1">
                                          <div className="h-0.5 w-full bg-zinc-300 rounded-sm" />
                                          <div className="h-0.5 w-5/6 bg-zinc-200 rounded-sm" />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "sidebar") {
                                  return (
                                    <div className="absolute inset-0 flex bg-white font-sans select-none">
                                      <div className={`w-[28%] ${primaryBg} p-1.5 flex flex-col gap-1 text-[5px] text-white opacity-90`}>
                                        <div className="h-1 w-full bg-white/40 rounded-sm" />
                                        <div className="h-0.5 w-2/3 bg-white/30 rounded-sm" />
                                        <div className="mt-auto h-0.5 w-full bg-white/20 rounded-sm" />
                                      </div>
                                      <div className="flex-1 p-2 space-y-1.5 bg-zinc-50/50">
                                        <div className={`h-1.5 w-1/2 ${primaryBg} rounded-sm opacity-20`} />
                                        <div className="space-y-0.5 w-full">
                                          <div className="h-0.5 w-full bg-zinc-200 rounded-sm" />
                                          <div className="h-0.5 w-5/6 bg-zinc-200 rounded-sm" />
                                          <div className="h-0.5 w-full bg-zinc-200 rounded-sm" />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                }

                                if (layout === "developer") {
                                  return (
                                    <div className="absolute inset-0 bg-zinc-950 font-mono text-[4.5px] p-2 text-indigo-400 border border-zinc-900 select-none">
                                      <div className="flex gap-0.5 mb-1 opacity-70">
                                        <span className="h-0.5 w-0.5 rounded-full bg-red-500" />
                                        <span className="h-0.5 w-0.5 rounded-full bg-yellow-500" />
                                        <span className="h-0.5 w-0.5 rounded-full bg-green-500" />
                                      </div>
                                      <span className="text-emerald-500">&gt; cat config.json</span><br/>
                                      <span className="text-white"># Suraj V.</span><br/>
                                      <span className="text-zinc-500">{"// Tech Stack ..."}</span>
                                    </div>
                                  );
                                }

                                if (layout === "corporate" || layout === "modern" || layout === "tech") {
                                  return (
                                    <div className="absolute inset-0 p-2 flex flex-col justify-between bg-white font-sans select-none">
                                      <div className={`${primaryBg} h-2 rounded-sm flex justify-between items-center px-1.5 text-white w-full opacity-90`}>
                                        <div className="h-0.5 w-12 bg-white/40 rounded-sm" />
                                        <div className="h-0.5 w-6 bg-white/20 rounded-sm" />
                                      </div>
                                      <div className="space-y-1 w-full mt-2">
                                        <div className="h-0.5 w-full bg-zinc-200 rounded-sm" />
                                        <div className="h-0.5 w-5/6 bg-zinc-200 rounded-sm" />
                                      </div>
                                    </div>
                                  );
                                }

                                // Default / ATS / Elegant / Executive
                                return (
                                  <div className="absolute inset-0 p-2 flex flex-col justify-between items-center text-center bg-white font-sans select-none">
                                    <div className="space-y-0.5 mt-1">
                                      <div className={`h-1.5 w-16 ${primaryBg} rounded mx-auto opacity-80`} />
                                      <div className="h-0.5 w-24 bg-zinc-400 rounded mx-auto" />
                                    </div>
                                    <div className="w-full space-y-0.5 my-1">
                                      <div className="h-0.5 w-full bg-zinc-150 rounded" />
                                      <div className="h-0.5 w-full bg-zinc-150 rounded" />
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>

                            {/* Text info */}
                            <div className="flex justify-between items-start w-full gap-2">
                              <div>
                                <h4 className="font-bold text-xs group-hover:text-primary transition-colors text-foreground">{t.name}</h4>
                                <span className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider mt-0.5 block">{t.category}</span>
                              </div>
                              <span className="px-1.5 py-0.5 rounded-full text-[8px] font-extrabold tracking-wider bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20 uppercase shrink-0">
                                Free
                              </span>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-1.5 leading-normal line-clamp-2">{t.description}</p>
                          </div>

                          <div className="mt-4 flex gap-2 w-full">
                            <button
                              type="button"
                              onClick={() => handleTemplateChange(t.id)}
                              className={`flex-1 py-2 rounded-xl text-[10px] font-bold text-center transition-all cursor-pointer ${
                                isActive
                                  ? "bg-primary text-primary-foreground border border-primary shadow-sm"
                                  : "bg-secondary text-foreground hover:bg-secondary/80 border border-border"
                              }`}
                            >
                              {isActive ? "Active Layout" : "Use Template"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Contact Tab */}
            {activeEditorTab === "personalInfo" && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold border-b border-border pb-1">Contact Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Full Name</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.fullName || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "fullName", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Job Title</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.jobTitle || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "jobTitle", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Email</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.email || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "email", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Phone</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.phone || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "phone", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Location</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.location || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "location", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">LinkedIn Link</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.linkedin || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "linkedin", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">GitHub Link</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.github || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "github", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Portfolio Link</label>
                    <input
                      type="text"
                      value={structuredData.personalInfo.portfolio || ""}
                      onChange={(e) => handleUpdateField("personalInfo", "portfolio", e.target.value)}
                      className="block w-full h-10 px-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Summary Tab */}
            {activeEditorTab === "summary" && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold border-b border-border pb-1">Professional Summary</h3>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase block">Profile Statement</label>
                  <textarea
                    rows={8}
                    value={structuredData.summary || ""}
                    onChange={(e) => setStructuredData((prev) => (prev ? { ...prev, summary: e.target.value } : prev))}
                    className="block w-full p-3 rounded-lg border border-input bg-card text-xs text-foreground focus:outline-none focus:border-primary resize-y leading-relaxed"
                    placeholder="Write a professional summary statement..."
                  />
                </div>
              </div>
            )}

            {/* Skills Tab */}
            {activeEditorTab === "skills" && (
              <div className="space-y-6">
                <h3 className="text-sm font-bold border-b border-border pb-1">Core Tech Stack Skills</h3>
                
                {(["frontend", "backend", "database", "tools", "other"] as const).map((category) => {
                  const items = structuredData.skills[category] || [];
                  return (
                    <div key={category} className="space-y-2 p-4 bg-card border border-border rounded-xl">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold uppercase text-primary tracking-wide capitalize">{category} Skills</span>
                        <button
                          onClick={() => handleAddSkill(category)}
                          className="px-2.5 py-1 rounded bg-secondary hover:bg-muted border border-border text-[10px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add Item</span>
                        </button>
                      </div>

                      {items.length === 0 ? (
                        <p className="text-[10px] text-muted-foreground italic">No skills listed in this category.</p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {items.map((skill: string, idx: number) => (
                            <div key={idx} className="flex items-center gap-1 bg-background border border-border rounded p-1">
                              <input
                                type="text"
                                value={skill}
                                onChange={(e) => handleUpdateSkill(category, idx, e.target.value)}
                                className="w-full bg-transparent border-none text-[10.5px] px-1 text-foreground focus:outline-none focus:ring-0"
                              />
                              <button
                                onClick={() => handleRemoveSkill(category, idx)}
                                className="text-muted-foreground hover:text-red-400 p-0.5"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Experience Tab */}
            {activeEditorTab === "experience" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b border-border pb-1">
                  <h3 className="text-sm font-bold">Employment & Experience</h3>
                  <button
                    onClick={() => handleAddArrayItem("experience", {
                      role: "Software Developer",
                      company: "New Company Inc.",
                      location: "New York, NY",
                      startDate: "Jan 2026",
                      endDate: "Present",
                      bullets: ["Implemented web solutions..."]
                    })}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-muted border border-border text-[11px] font-semibold text-foreground transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Job Work</span>
                  </button>
                </div>

                {(!structuredData.experience || structuredData.experience.length === 0) ? (
                  <p className="text-xs text-muted-foreground italic text-center py-10">No professional experience listed.</p>
                ) : (
                  <div className="space-y-6">
                    {structuredData.experience.map((exp, expIdx) => (
                      <div key={expIdx} className="p-4 rounded-xl bg-card border border-border space-y-4 relative">
                        <button
                          onClick={() => handleRemoveArrayItem("experience", expIdx)}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/5 border border-border cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Role / Title</label>
                            <input
                              type="text"
                              value={exp.role || ""}
                              onChange={(e) => handleUpdateArrayField("experience", expIdx, "role", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Company</label>
                            <input
                              type="text"
                              value={exp.company || ""}
                              onChange={(e) => handleUpdateArrayField("experience", expIdx, "company", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Location</label>
                            <input
                              type="text"
                              value={exp.location || ""}
                              onChange={(e) => handleUpdateArrayField("experience", expIdx, "location", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-muted-foreground uppercase">Start Date</label>
                              <input
                                type="text"
                                value={exp.startDate || ""}
                                onChange={(e) => handleUpdateArrayField("experience", expIdx, "startDate", e.target.value)}
                                className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-muted-foreground uppercase">End Date</label>
                              <input
                                type="text"
                                value={exp.endDate || ""}
                                onChange={(e) => handleUpdateArrayField("experience", expIdx, "endDate", e.target.value)}
                                className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Bullets Sub-section */}
                        <div className="space-y-2 border-t border-border pt-4">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase">Achievement Bullets</span>
                            <button
                              onClick={() => handleAddBullet("experience", expIdx)}
                              className="px-2 py-1 rounded bg-secondary hover:bg-muted border border-border text-[9px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add Bullet</span>
                            </button>
                          </div>

                          <div className="space-y-2">
                            {exp.bullets?.map((bullet: string, bulletIdx: number) => (
                              <div key={bulletIdx} className="flex gap-2 items-start bg-background p-1.5 rounded border border-border">
                                <textarea
                                  rows={2}
                                  value={bullet}
                                  onChange={(e) => handleUpdateBullet("experience", expIdx, bulletIdx, e.target.value)}
                                  className="w-full bg-transparent border-none text-[10.5px] leading-relaxed resize-none focus:outline-none focus:ring-0 text-foreground"
                                />
                                <button
                                  onClick={() => handleRemoveBullet("experience", expIdx, bulletIdx)}
                                  className="text-muted-foreground hover:text-red-400 p-0.5 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Projects Tab */}
            {activeEditorTab === "projects" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b border-border pb-1">
                  <h3 className="text-sm font-bold">Project Portfolios</h3>
                  <button
                    onClick={() => handleAddArrayItem("projects", {
                      name: "New Software Application",
                      techStack: ["React", "Node.js"],
                      description: "Created a full platform containing visual dashboard components...",
                      bullets: []
                    })}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-muted border border-border text-[11px] font-semibold text-foreground transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Project</span>
                  </button>
                </div>

                {(!structuredData.projects || structuredData.projects.length === 0) ? (
                  <p className="text-xs text-muted-foreground italic text-center py-10">No projects listed.</p>
                ) : (
                  <div className="space-y-6">
                    {structuredData.projects.map((proj, projIdx) => (
                      <div key={projIdx} className="p-4 rounded-xl bg-card border border-border space-y-4 relative">
                        <button
                          onClick={() => handleRemoveArrayItem("projects", projIdx)}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/5 border border-border cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Project Name</label>
                            <input
                              type="text"
                              value={proj.name || ""}
                              onChange={(e) => handleUpdateArrayField("projects", projIdx, "name", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Tech Stack (comma separated)</label>
                            <input
                              type="text"
                              value={proj.techStack?.join(", ") || ""}
                              onChange={(e) => handleUpdateArrayField("projects", projIdx, "techStack", e.target.value.split(",").map(s => s.trim()))}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-muted-foreground uppercase block">Description</label>
                          <textarea
                            rows={3}
                            value={proj.description || ""}
                            onChange={(e) => handleUpdateArrayField("projects", projIdx, "description", e.target.value)}
                            className="block w-full p-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none resize-none leading-relaxed"
                          />
                        </div>

                        <div className="space-y-2 border-t border-border pt-3">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase">Project Highlights</span>
                            <button
                              type="button"
                              onClick={() => handleAddBullet("projects", projIdx)}
                              className="px-2 py-1 rounded bg-secondary hover:bg-muted border border-border text-[9px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Add Bullet</span>
                            </button>
                          </div>
                          <div className="space-y-2">
                            {proj.bullets?.map((bullet: string, bulletIdx: number) => (
                              <div key={bulletIdx} className="flex gap-2 items-start bg-background p-1.5 rounded border border-border">
                                <textarea
                                  rows={2}
                                  value={bullet}
                                  onChange={(e) => handleUpdateBullet("projects", projIdx, bulletIdx, e.target.value)}
                                  className="w-full bg-transparent border-none text-[10.5px] leading-relaxed resize-none focus:outline-none focus:ring-0 text-foreground"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveBullet("projects", projIdx, bulletIdx)}
                                  className="text-muted-foreground hover:text-red-400 p-0.5 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Education Tab */}
            {activeEditorTab === "education" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center border-b border-border pb-1">
                  <h3 className="text-sm font-bold">Academic Education</h3>
                  <button
                    onClick={() => handleAddArrayItem("education", {
                      degree: "B.S. Software Engineering",
                      institution: "State University",
                      year: "2026",
                      score: "3.7 GPA"
                    })}
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-muted border border-border text-[11px] font-semibold text-foreground transition-all cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Degree</span>
                  </button>
                </div>

                {(!structuredData.education || structuredData.education.length === 0) ? (
                  <p className="text-xs text-muted-foreground italic text-center py-10">No education items listed.</p>
                ) : (
                  <div className="space-y-6">
                    {structuredData.education.map((edu, eduIdx) => (
                      <div key={eduIdx} className="p-4 rounded-xl bg-card border border-border space-y-4 relative">
                        <button
                          onClick={() => handleRemoveArrayItem("education", eduIdx)}
                          className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/5 border border-border cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Degree / Course</label>
                            <input
                              type="text"
                              value={edu.degree || ""}
                              onChange={(e) => handleUpdateArrayField("education", eduIdx, "degree", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Institution / School</label>
                            <input
                              type="text"
                              value={edu.institution || ""}
                              onChange={(e) => handleUpdateArrayField("education", eduIdx, "institution", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Graduation Year</label>
                            <input
                              type="text"
                              value={edu.year || ""}
                              onChange={(e) => handleUpdateArrayField("education", eduIdx, "year", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Score / GPA (optional)</label>
                            <input
                              type="text"
                              value={edu.score || ""}
                              onChange={(e) => handleUpdateArrayField("education", eduIdx, "score", e.target.value)}
                              className="block w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Extras Tab */}
            {activeEditorTab === "extras" && (
              <div className="space-y-6">
                <h3 className="text-sm font-bold border-b border-border pb-1">Additional Credentials</h3>
                
                {/* Certifications list */}
                <div className="space-y-3 p-4 bg-card border border-border rounded-xl">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold uppercase text-primary tracking-wide">Certifications</span>
                    <button
                      onClick={() => handleAddArrayItem("certifications", "New Professional Certification")}
                      className="px-2 py-1 rounded bg-secondary hover:bg-muted border border-border text-[9px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                  {(!structuredData?.certifications || structuredData.certifications.length === 0) ? (
                    <p className="text-[10px] text-muted-foreground italic">No certifications listed.</p>
                  ) : (
                    <div className="space-y-2">
                      {structuredData.certifications.map((cert, idx: number) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_76px_auto] gap-2 items-center bg-background border border-border rounded p-2">
                          <input
                            type="text"
                            placeholder="Certification name"
                            value={typeof cert === "string" ? cert : cert.name}
                            onChange={(e) => {
                              const updated = [...(structuredData?.certifications || [])];
                              updated[idx] = { name: e.target.value, issuer: typeof cert === "string" ? "" : cert.issuer, year: typeof cert === "string" ? "" : cert.year };
                              setStructuredData((prev) => (prev ? { ...prev, certifications: updated } : prev));
                            }}
                            className="w-full bg-transparent border-none text-[10.5px] px-1 text-foreground focus:outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Issuer (optional)"
                            value={typeof cert === "string" ? "" : cert.issuer}
                            onChange={(e) => {
                              const updated = [...(structuredData?.certifications || [])];
                              updated[idx] = { name: typeof cert === "string" ? cert : cert.name, issuer: e.target.value, year: typeof cert === "string" ? "" : cert.year };
                              setStructuredData((prev) => (prev ? { ...prev, certifications: updated } : prev));
                            }}
                            className="w-full bg-transparent border-l border-border text-[10.5px] px-2 text-foreground focus:outline-none"
                          />
                          <input
                            type="text"
                            placeholder="Year"
                            value={typeof cert === "string" ? "" : cert.year}
                            onChange={(e) => {
                              const updated = [...(structuredData?.certifications || [])];
                              updated[idx] = { name: typeof cert === "string" ? cert : cert.name, issuer: typeof cert === "string" ? "" : cert.issuer, year: e.target.value };
                              setStructuredData((prev) => (prev ? { ...prev, certifications: updated } : prev));
                            }}
                            className="w-full bg-transparent border-l border-border text-[10.5px] px-2 text-foreground focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (structuredData?.certifications || []).filter((_, i) => i !== idx);
                              setStructuredData((prev) => (prev ? { ...prev, certifications: updated } : prev));
                            }}
                            className="text-muted-foreground hover:text-red-400 p-0.5 justify-self-end"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Achievements list */}
                <div className="space-y-3 p-4 bg-card border border-border rounded-xl">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold uppercase text-primary tracking-wide">Achievements</span>
                    <button
                      onClick={() => handleAddArrayItem("achievements", "New Career Milestone Achievement")}
                      className="px-2 py-1 rounded bg-secondary hover:bg-muted border border-border text-[9px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                  {(!structuredData?.achievements || structuredData.achievements.length === 0) ? (
                    <p className="text-[10px] text-muted-foreground italic">No achievements listed.</p>
                  ) : (
                    <div className="space-y-2">
                      {structuredData.achievements.map((ach: string, idx: number) => (
                        <div key={idx} className="flex gap-2 items-center bg-background border border-border rounded p-1.5">
                          <input
                            type="text"
                            value={ach}
                            onChange={(e) => {
                              const updated = [...(structuredData?.achievements || [])];
                              updated[idx] = e.target.value;
                              setStructuredData((prev) => (prev ? { ...prev, achievements: updated } : prev));
                            }}
                            className="w-full bg-transparent border-none text-[10.5px] px-1 text-foreground focus:outline-none"
                          />
                          <button
                            onClick={() => {
                              const updated = (structuredData?.achievements || []).filter((_, i) => i !== idx);
                              setStructuredData((prev) => (prev ? { ...prev, achievements: updated } : prev));
                            }}
                            className="text-muted-foreground hover:text-red-400 p-0.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Languages list */}
                <div className="space-y-3 p-4 bg-card border border-border rounded-xl">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-bold uppercase text-primary tracking-wide">Languages</span>
                    <button
                      type="button"
                      onClick={() => {
                        setStructuredData((prev) =>
                          prev ? { ...prev, languages: [...(prev.languages || []), "English (Fluent)"] } : prev
                        );
                      }}
                      className="px-2 py-1 rounded bg-secondary hover:bg-muted border border-border text-[9px] font-bold text-foreground transition-all cursor-pointer flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                  {(!structuredData?.languages || structuredData.languages.length === 0) ? (
                    <p className="text-[10px] text-muted-foreground italic">No languages listed.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {structuredData.languages.map((lang: string, idx: number) => (
                        <div key={idx} className="flex gap-2 items-center bg-background border border-border rounded p-1.5">
                          <input
                            type="text"
                            value={lang}
                            onChange={(e) => {
                              const updated = [...(structuredData?.languages || [])];
                              updated[idx] = e.target.value;
                              setStructuredData((prev) => (prev ? { ...prev, languages: updated } : prev));
                            }}
                            className="w-full bg-transparent border-none text-[10.5px] px-1 text-foreground focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const updated = (structuredData?.languages || []).filter((_, i) => i !== idx);
                              setStructuredData((prev) => (prev ? { ...prev, languages: updated } : prev));
                            }}
                            className="text-muted-foreground hover:text-red-400 p-0.5"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* JSON Editor & Export Tab */}
            {activeEditorTab === "json" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div>
                    <h3 className="text-sm font-bold">Structured Resume JSON</h3>
                    <p className="text-[11px] text-muted-foreground">
                      Inspect, validate, copy, download, or import schema-normalized JSON.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(jsonEditorText).catch(() => null);
                        setJsonCopied(true);
                        setTimeout(() => setJsonCopied(false), 1600);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-[11px] font-semibold cursor-pointer"
                    >
                      {jsonCopied ? "Copied JSON" : "Copy JSON"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([jsonEditorText], { type: "application/json" });
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement("a");
                        a.href = url;
                        a.download = `${(structuredData?.personalInfo.fullName || "resume").replace(/\s+/g, "_")}.json`;
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        window.URL.revokeObjectURL(url);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-[11px] font-semibold cursor-pointer"
                    >
                      Download .json
                    </button>
                  </div>
                </div>

                <textarea
                  rows={18}
                  value={jsonEditorText}
                  onChange={(e) => setJsonEditorText(e.target.value)}
                  aria-label="Resume structured JSON editor"
                  className="w-full rounded-xl border border-input bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground focus:outline-none focus:border-primary"
                />

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (structuredData) {
                        setJsonEditorText(JSON.stringify(normalizeResumeData(structuredData), null, 2));
                        setError("");
                      }
                    }}
                    className="px-3 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-secondary cursor-pointer"
                  >
                    Reset from Form
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = parseAndNormalizeResumeJson(jsonEditorText);
                      if (!res.ok) {
                        setError(res.error);
                        setSuccess("");
                        return;
                      }
                      setError("");
                      setStructuredData(res.data);
                      setJsonEditorText(JSON.stringify(res.data, null, 2));
                      setSuccess("Valid JSON applied to live preview and editor.");
                    }}
                    className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-95 cursor-pointer"
                  >
                    Validate &amp; Apply JSON
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Resume Live A4 Page Preview */}
        <div className="w-full lg:w-1/2 bg-secondary/35 p-4 sm:p-8 flex justify-center items-start overflow-y-auto min-h-[600px] lg:min-h-0">
          <div 
            className="w-full max-w-[800px] border border-border/80 rounded-xl overflow-hidden bg-white text-black shadow-2xl scale-[0.98] origin-top transition-all duration-300"
            style={{ minHeight: "1000px" }}
          >
            {/* Direct template render pass */}
            <TemplateComponent data={normalizeResumeData(structuredData)} isPremiumUser={isPremiumUser} />
          </div>
        </div>
      </div>

      {/* Upgrade SaaS plan payment modal */}
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        onSuccess={() => {
          window.location.reload();
        }}
      />

      {/* AI Improvement Rewrite Dialog Modal */}
      {showImproveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowImproveModal(false)} />
          <div className="relative bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl overflow-hidden flex flex-col text-left animate-zoom-in text-foreground">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary animate-pulse" />
                <span>Gemini Resume Rewrite Optimizer</span>
              </h3>
              <button
                onClick={() => setShowImproveModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Provide target instructions and Gemini will professionalize all bullet points, improve phrasing impact, fix grammar, and tailor keywords.
              </p>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Target Developer Role</label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="block w-full h-10 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none"
                  >
                    <option value="Frontend Developer">Frontend Developer</option>
                    <option value="Backend Developer">Backend Developer</option>
                    <option value="Full Stack Developer">Full Stack Developer</option>
                    <option value="Software Engineer">Software Engineer</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-muted-foreground uppercase">Optimization Style</label>
                  <select
                    value={improveStyle}
                    onChange={(e) => setImproveStyle(e.target.value)}
                    className="block w-full h-10 px-3 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none"
                  >
                    <option value="ATS Friendly">ATS Friendly</option>
                    <option value="Add Stronger Bullet Points">Add Stronger Bullet Points</option>
                    <option value="Fix Grammar & Add Missing Keywords">Fix Grammar & Add Keywords</option>
                  </select>
                </div>

                <div className="flex items-center gap-2.5 p-2 rounded-lg bg-black/5 dark:bg-black/25 border border-border">
                  <input
                    type="checkbox"
                    id="optimize-one-page"
                    checked={makeOnePage}
                    onChange={(e) => setMakeOnePage(e.target.checked)}
                    className="h-4 w-4 rounded border-input text-primary focus:ring-primary cursor-pointer"
                  />
                  <label htmlFor="optimize-one-page" className="text-xs font-semibold cursor-pointer select-none text-muted-foreground">
                    Compact layouts for single-page rules
                  </label>
                </div>
              </div>

              <button
                onClick={handleImproveWithAI}
                disabled={improving}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md shadow-primary/20 cursor-pointer"
              >
                {improving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Rewriting & Aligning...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 animate-pulse" />
                    <span>Improve Resume with AI</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
