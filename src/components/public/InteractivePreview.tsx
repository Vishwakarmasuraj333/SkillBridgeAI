"use client";

import { useState } from "react";
import { FileText, GitBranch, GitCompare, FlaskConical, CheckCircle2, AlertTriangle } from "lucide-react";

type PreviewTab = "resume" | "github" | "matcher" | "ml";

const TABS: Array<{ id: PreviewTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "resume", label: "Resume ATS Rubric", icon: FileText },
  { id: "github", label: "GitHub Analyzer", icon: GitBranch },
  { id: "matcher", label: "Job Matcher", icon: GitCompare },
  { id: "ml", label: "ML Research Engine", icon: FlaskConical },
];

export function InteractivePreview() {
  const [active, setActive] = useState<PreviewTab>("resume");

  return (
    <div className="rounded-2xl border border-border bg-card shadow-2xl overflow-hidden glow-primary">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border bg-secondary/40">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
          <span className="ml-2 text-xs font-mono text-muted-foreground">workspace-preview • illustrative example</span>
        </div>
        <div role="tablist" aria-label="Product capability preview" className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = active === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActive(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div key={active} className="p-6 md:p-8 animate-zoom-in text-left">
        {active === "resume" && (
          <div className="grid md:grid-cols-3 gap-6 items-start">
            <div className="p-5 rounded-xl bg-secondary/50 border border-border space-y-2">
              <p className="text-xs font-mono uppercase text-muted-foreground">Deterministic + Semantic</p>
              <p className="text-3xl font-extrabold text-primary">Rubric Breakdown</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Separates verifiable formatting checks (sections, word density, metrics, links) from semantic AI recommendations.
              </p>
            </div>
            <div className="md:col-span-2 grid sm:grid-cols-2 gap-3">
              {[
                { label: "Standard ATS Sections", detail: "Checks Experience, Education, Skills, Projects headings" },
                { label: "Quantified Impact Metrics", detail: "Counts %, latency ms, and scale indicators" },
                { label: "Action Verb Density", detail: "Evaluates active engineering vocabulary" },
                { label: "Contact & Profile Links", detail: "Validates email, phone, GitHub/LinkedIn reachability" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-4 rounded-xl border border-border bg-background/60 flex items-start gap-3 transition-colors duration-150 hover:border-primary/35"
                >
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{item.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {active === "github" && (
          <div className="grid md:grid-cols-3 gap-6 items-start">
            <div className="p-5 rounded-xl bg-secondary/50 border border-border space-y-2">
              <p className="text-xs font-mono uppercase text-muted-foreground">Evidence-Based Audit</p>
              <p className="text-2xl font-extrabold text-primary">Static API Inspection</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Inspects public repositories via GitHub REST API without executing untrusted repository scripts on the server.
              </p>
            </div>
            <div className="md:col-span-2 space-y-3">
              <div className="p-4 rounded-xl border border-border bg-background/60 flex items-start gap-3">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Dependency, Test &amp; CI Discovery</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Detects package manifests, GitHub Actions workflows, test files, Dockerfiles, and README coverage with file paths.
                  </p>
                </div>
              </div>
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 flex items-start gap-3">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">Automatic Secret Redaction</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Flags committed .env files or credential patterns and replaces sensitive tokens with [REDACTED_SECRET] before storage.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {active === "matcher" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-border bg-background/60 space-y-2">
              <p className="text-sm font-bold text-foreground">Evidence-Linked Skill Comparison</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Compares resume text against pasted job descriptions, highlighting matching skills, missing qualifications, and honest transferable strengths without suggesting fabricated experience.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-border bg-background/60 space-y-2">
              <p className="text-sm font-bold text-foreground">TF-IDF Lexical Alignment + AI Gap Review</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Pairs deterministic TF-IDF cosine similarity from the Python ML service with structured gap explanations saved directly to your history.
              </p>
            </div>
          </div>
        )}

        {active === "ml" && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl border border-border bg-background/60 space-y-2">
              <p className="text-sm font-bold text-foreground">Job Posting Risk Classifier</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                FastAPI + scikit-learn pipeline comparing Logistic Regression, Linear SVM, and Random Forest with stratified train/test isolation, confusion matrices, Precision/Recall/F1, and ROC-AUC.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-border bg-background/60 space-y-2">
              <p className="text-sm font-bold text-foreground">Academic Reproducibility</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Includes dataset provenance cards, model cards, leakage checks, pytest verification, and clear separation between synthetic test fixtures and full-dataset benchmarks.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
