"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Target,
  Loader2,
  Info,
  Award,
  Compass,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Database,
} from "lucide-react";

interface SkillGapRow {
  skillSlug: string;
  canonicalName: string;
  category: string;
  importance: "REQUIRED" | "PREFERRED";
  requiredProficiency: number;
  currentProficiency: number;
  currentProficiencyLabel: string;
  evidenceState: string;
  evidenceSources: string[];
  evidenceFreshness: string;
  gapLevel: number | null;
  statusDisplay: string;
  unmetPrerequisites: string[];
  priorityScore: number;
  priorityBand: string;
  priorityExplanation: string;
  validationMethod: string;
  resources: Array<{ title: string; url: string; isFree: boolean; provider: string }>;
}

interface SkillGapResponse {
  report: {
    targetRole: string;
    assessedOrEvidencedCount: number;
    missingCount: number;
    outdatedCount: number;
    matchedRequiredCount: number;
    totalRequiredCount: number;
    overallReadinessNote: string;
    formulaDocumentation: {
      disclaimer: string;
      gapFormula: string;
      weights: Record<string, number>;
    };
    requiredSkills: SkillGapRow[];
    preferredSkills: SkillGapRow[];
    learningSequence: Array<{
      step: number;
      skillSlug: string;
      canonicalName: string;
      priorityScore: number;
      prerequisiteSlugs: string[];
    }>;
    transferableSkills: Array<{
      skillSlug: string;
      canonicalName: string;
      currentProficiency: number;
      source: string;
    }>;
  };
  dataSources: Array<{ kind: string; label: string }>;
  availableRoles: Array<{ slug: string; title: string; domain: string }>;
}

const BAND_COLORS: Record<string, string> = {
  CRITICAL: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  HIGH: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
  MEDIUM: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
  LOW: "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30",
  MET: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
};

export default function SkillGapWorkspace() {
  const [roleInput, setRoleInput] = useState("");
  const [jdText, setJdText] = useState("");
  const [data, setData] = useState<SkillGapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningCustom, setRunningCustom] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/skill-gap");
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load skill gap analysis.");
          return;
        }
        setData(json);
        setRoleInput(json.report?.targetRole || "");
      } catch {
        if (active) setError("Network error running skill gap analysis.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function runCustomComparison(e: React.FormEvent) {
    e.preventDefault();
    setRunningCustom(true);
    setError(null);

    try {
      const res = await fetch("/api/skill-gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: roleInput.trim() || undefined,
          jobDescriptionText: jdText.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Custom skill comparison failed.");
        return;
      }
      setData(json);
    } catch {
      setError("Network error running comparison.");
    } finally {
      setRunningCustom(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-sm text-muted-foreground flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        Running deterministic skill-gap comparison...
      </div>
    );
  }

  const report = data?.report;

  return (
    <div className="space-y-6 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <Target className="h-6 w-6 text-emerald-600" />
            <span>AI Skill Gap Analyzer & Scoring Engine</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Compares evidenced competencies (assessments, verified repos, approved docs & profile) against role requirements using explicit ordinal scales (0 = no evidence yet).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            <Info className="h-3.5 w-3.5 text-cyan-600" />
            {showFormula ? "Hide Scoring Formulas" : "Scoring Formulas & Scale"}
          </button>
          <Link
            href="/dashboard/career-roadmap"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Compass className="h-3.5 w-3.5" />
            Build Roadmap
          </Link>
        </div>
      </div>

      {showFormula && report && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 text-xs space-y-2">
          <p className="font-semibold text-foreground">
            Deterministic Skill-Gap & Priority Formula Documentation
          </p>
          <p className="text-muted-foreground">{report.formulaDocumentation.disclaimer}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="font-semibold">Ordinal Scale & Gap Calculation</p>
              <p className="font-mono text-[11px] mt-1">{report.formulaDocumentation.gapFormula}</p>
              <p className="text-muted-foreground mt-1">
                0 = No evidence available (displays &ldquo;Needs assessment&rdquo;, never treated as zero ability); 1 = Beginner .. 5 = Expert.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="font-semibold">Priority Weights (0-100)</p>
              <p className="text-muted-foreground mt-1">
                Importance ({Math.round(report.formulaDocumentation.weights.importance * 100)}%) • Gap ({Math.round(report.formulaDocumentation.weights.proficiencyGap * 100)}%) • Prerequisite Unblock ({Math.round(report.formulaDocumentation.weights.prerequisiteUnblock * 100)}%) • Evidence Confidence Need ({Math.round(report.formulaDocumentation.weights.evidenceConfidenceNeed * 100)}%) • Goal Alignment ({Math.round(report.formulaDocumentation.weights.goalAlignment * 100)}%)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Role + JD Form */}
      <form
        onSubmit={runCustomComparison}
        className="rounded-xl border border-border bg-card p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label className="text-xs font-medium">Target Role Framework (or type custom)</label>
            <input
              list="skill-gap-roles"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="Select or enter a target role..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
            <datalist id="skill-gap-roles">
              {(data?.availableRoles || []).map((r) => (
                <option key={r.slug} value={r.title} />
              ))}
            </datalist>
          </div>
          <div className="md:col-span-5 space-y-1">
            <label className="text-xs font-medium">Optional Job Description Text to Merge</label>
            <input
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste optional JD requirements to include..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={runningCustom}
              className="w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
            >
              {runningCustom ? "Analyzing..." : "Compare"}
            </button>
          </div>
        </div>

        {/* Data Sources Transparency Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          <span className="inline-flex items-center gap-1 text-muted-foreground font-medium">
            <Database className="h-3.5 w-3.5" />
            Data Sources Used:
          </span>
          {data?.dataSources && data.dataSources.length > 0 ? (
            data.dataSources.map((src, i) => (
              <span
                key={`${src.label}-${i}`}
                className="rounded-full border border-border bg-background px-2.5 py-0.5 text-muted-foreground"
              >
                {src.label}
              </span>
            ))
          ) : (
            <Link href="/dashboard/career-profile" className="text-emerald-600 underline">
              No profile/evidence sources added yet — configure Career Profile
            </Link>
          )}
        </div>
      </form>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {report && (
        <div className="space-y-6">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Target Role</p>
              <p className="text-sm font-bold mt-1">{report.targetRole}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Required Skills Met</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">
                {report.matchedRequiredCount} / {report.totalRequiredCount}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Needs Assessment</p>
              <p className="text-xl font-bold text-amber-600 mt-1">{report.missingCount}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Outdated Evidence</p>
              <p className="text-xl font-bold text-rose-600 mt-1">{report.outdatedCount}</p>
            </div>
          </div>

          <p className="text-xs text-muted-foreground bg-muted/30 border border-border rounded-lg px-4 py-2.5">
            {report.overallReadinessNote}
          </p>

          {/* Learning Sequence */}
          {report.learningSequence.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <h2 className="text-sm font-semibold">
                Prerequisite-Ordered Learning Sequence
              </h2>
              <div className="flex flex-wrap gap-2">
                {report.learningSequence.map((item) => (
                  <div
                    key={item.skillSlug}
                    className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs flex items-center gap-2"
                  >
                    <span className="h-5 w-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {item.step}
                    </span>
                    <span className="font-medium">{item.canonicalName}</span>
                    <span className="text-[10px] text-muted-foreground">
                      P:{item.priorityScore}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Detailed Skill Cards */}
          {[
            { title: "Required Competencies", list: report.requiredSkills },
            { title: "Preferred / Role-Expanding Competencies", list: report.preferredSkills },
          ].map(
            (group) =>
              group.list.length > 0 && (
                <div key={group.title} className="space-y-3">
                  <h2 className="text-sm font-semibold">{group.title}</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {group.list.map((sk) => (
                      <div
                        key={sk.skillSlug}
                        className="rounded-xl border border-border bg-card p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-semibold">{sk.canonicalName}</h3>
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                {sk.category}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {sk.statusDisplay} • Required: L{sk.requiredProficiency} • Current:{" "}
                              {sk.currentProficiency === 0
                                ? "Unknown (No evidence)"
                                : `L${sk.currentProficiency} (${sk.currentProficiencyLabel})`}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              BAND_COLORS[sk.priorityBand] || "border-border"
                            }`}
                          >
                            {sk.priorityBand} ({sk.priorityScore})
                          </span>
                        </div>

                        <p className="text-xs text-muted-foreground">{sk.priorityExplanation}</p>

                        {sk.unmetPrerequisites.length > 0 && (
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Unmet prerequisites: {sk.unmetPrerequisites.join(", ")}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                          <div className="flex flex-wrap gap-1.5">
                            {sk.evidenceSources.length > 0 ? (
                              sk.evidenceSources.map((src) => (
                                <span
                                  key={src}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300"
                                >
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  {src}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-muted-foreground">
                                State: {sk.evidenceState}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {sk.resources[0] && (
                              <a
                                href={sk.resources[0].url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-cyan-600 hover:underline"
                              >
                                Docs ({sk.resources[0].isFree ? "Free" : "Paid"})
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <Link
                              href={`/dashboard/skill-assessment?skill=${encodeURIComponent(sk.skillSlug)}`}
                              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium hover:bg-muted"
                            >
                              <Award className="h-3 w-3 text-emerald-600" />
                              Assess
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )
          )}

          {/* Transferable Skills */}
          {report.transferableSkills.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <h2 className="text-sm font-semibold">
                Evidenced Transferable Skills Beyond Role Template
              </h2>
              <div className="flex flex-wrap gap-2">
                {report.transferableSkills.map((t) => (
                  <span
                    key={t.skillSlug}
                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs"
                  >
                    {t.canonicalName} (L{t.currentProficiency} — {t.source})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
