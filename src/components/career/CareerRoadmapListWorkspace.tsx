"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Loader2,
  Plus,
  Archive,
  RotateCcw,
  Trash2,
  Pause,
  Play,
  ArrowRight,
  Download,
  ShieldAlert,
  Sparkles,
  Clock,
  Layers,
} from "lucide-react";
import { CareerPipelineDiagram } from "./RoadmapVisualFlow";

interface RoadmapSummaryDto {
  id: string;
  title: string | null;
  targetRole: string;
  goalType: string;
  status: string;
  currentVersion: number;
  weeklyHoursBudget: number;
  skillGapSummary: string | null;
  missingSkills: string[];
  createdAt: string;
  timelineProjection?: {
    totalTasks: number;
    completedTasks: number;
    completionPercentage: number;
    remainingEstimatedHours: number;
    approximateWeeksRemaining: number;
    approximateCompletionDateIso: string;
  };
}

const ROLE_OPTIONS = [
  "Frontend Developer",
  "React Developer",
  "Full Stack Developer",
  "Backend Developer",
  "Data Analyst",
  "Data Scientist",
  "AI/ML Engineer",
  "Cybersecurity Analyst",
  "DevOps Engineer",
];

export default function CareerRoadmapListWorkspace() {
  const [roadmaps, setRoadmaps] = useState<RoadmapSummaryDto[]>([]);
  const [statusFilter, setStatusFilter] = useState<"ACTIVE_ALL" | "ARCHIVED">("ACTIVE_ALL");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [targetRole, setTargetRole] = useState("Full Stack Developer");
  const [goalType, setGoalType] = useState<"ROLE_TRANSITION" | "UPSKILL" | "JOB_SPECIFIC" | "CUSTOM">("ROLE_TRANSITION");
  const [skillsInput, setSkillsInput] = useState("");
  const [weeklyHoursBudget, setWeeklyHoursBudget] = useState(8);
  const [learningGoals, setLearningGoals] = useState("");
  const [constraints, setConstraints] = useState("");
  const [deterministicOnly, setDeterministicOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchRoadmaps = useCallback(async (filter: "ACTIVE_ALL" | "ARCHIVED") => {
    try {
      const qs = filter === "ARCHIVED" ? "?status=ARCHIVED" : "";
      const res = await fetch(`/api/career-roadmap${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load career roadmaps.");
        return;
      }
      setRoadmaps(json.roadmaps || []);
    } catch {
      setError("Network error while loading career roadmaps.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const qs = statusFilter === "ARCHIVED" ? "?status=ARCHIVED" : "";
    fetch(`/api/career-roadmap${qs}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error || "Unable to load career roadmaps.");
          return;
        }
        setRoadmaps(json.roadmaps || []);
      })
      .catch(() => {
        if (active) setError("Network error while loading career roadmaps.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  // Personalize defaults from the signed-in user's own Career Profile
  useEffect(() => {
    let active = true;
    fetch("/api/career-profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.profile) return;
        const prof = data.profile as {
          targetRole?: string;
          weeklyHoursAvailable?: number;
          technicalSkills?: Array<{ name?: string }>;
        };
        if (prof.targetRole && prof.targetRole.trim()) {
          setTargetRole(prof.targetRole.trim());
        }
        if (typeof prof.weeklyHoursAvailable === "number" && prof.weeklyHoursAvailable >= 1) {
          setWeeklyHoursBudget(prof.weeklyHoursAvailable);
        }
        if (Array.isArray(prof.technicalSkills) && prof.technicalSkills.length > 0) {
          const names = prof.technicalSkills
            .map((s) => s?.name?.trim())
            .filter((n): n is string => Boolean(n));
          if (names.length > 0) {
            setSkillsInput(names.join(", "));
          }
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNotice(null);

    try {
      const currentSkills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/career-roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          goalType,
          currentSkills,
          weeklyHoursBudget: Number(weeklyHoursBudget) || 8,
          learningGoals: learningGoals.trim() || undefined,
          constraints: constraints.trim() || undefined,
          deterministicOnly,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to generate career roadmap.");
        return;
      }

      setNotice(
        `Created ${json.roadmap.targetRole} v${json.roadmap.currentVersion} (~${json.timelineProjection?.approximateWeeksRemaining ?? 0} weeks approx.).`
      );
      setStatusFilter("ACTIVE_ALL");
      await fetchRoadmaps("ACTIVE_ALL");
    } catch {
      setError("Network error while creating roadmap.");
    } finally {
      setCreating(false);
    }
  }

  async function updateRoadmapStatus(id: string, status: "ACTIVE" | "PAUSED" | "ARCHIVED") {
    const res = await fetch(`/api/career-roadmap/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await fetchRoadmaps(statusFilter);
    }
  }

  async function deleteRoadmap(id: string) {
    const res = await fetch(`/api/career-roadmap/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConfirmDeleteId(null);
      await fetchRoadmaps(statusFilter);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 text-foreground">
      {/* Executive Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 md:p-6 shadow-xs">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              <span>Prerequisite DAG + AI Sprint Engine</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
              <Compass className="h-6 w-6 text-emerald-600 shrink-0" />
              <span>Personalized Career Roadmap Generator &amp; Tracker</span>
            </h1>
            <p className="text-xs text-muted-foreground max-w-2xl">
              Hybrid prerequisite graph + AI roadmap synthesis with persistent task tracking, version snapshots, progress-based adaptations, and PDF/CSV export.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/career-profile"
              className="rounded-xl border border-border bg-background/80 px-3.5 py-2 text-xs font-semibold hover:border-primary/40 hover:bg-muted transition-all duration-200 hover:-translate-y-0.5"
            >
              Career Profile
            </Link>
            <Link
              href="/dashboard/skill-gap"
              className="rounded-xl border border-border bg-background/80 px-3.5 py-2 text-xs font-semibold hover:border-primary/40 hover:bg-muted transition-all duration-200 hover:-translate-y-0.5"
            >
              Skill Gaps
            </Link>
          </div>
        </div>

        {/* Summary Metric Tiles */}
        <div className="relative z-10 mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Selected Target
            </p>
            <p className="text-sm font-bold text-foreground truncate mt-0.5">
              {targetRole || "Custom Role"}
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Weekly Commitment
            </p>
            <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
              <Clock className="h-3.5 w-3.5" />
              {Number(weeklyHoursBudget) || 8} hrs / week
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Roadmaps Tracked
            </p>
            <p className="text-sm font-bold text-foreground flex items-center gap-1.5 mt-0.5">
              <Layers className="h-3.5 w-3.5 text-cyan-500" />
              {roadmaps.length} {statusFilter === "ARCHIVED" ? "Archived" : "Active / Paused"}
            </p>
          </div>
          <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Planning Mode
            </p>
            <p className="text-sm font-bold text-foreground mt-0.5">
              {deterministicOnly ? "Deterministic DAG" : "Hybrid DAG + AI"}
            </p>
          </div>
        </div>
      </div>

      {/* Generator Card */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-border bg-card p-5 md:p-6 space-y-4 shadow-xs transition-colors hover:border-border/90"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight">Generate New Personalized Roadmap</h2>
          <span className="text-[11px] text-muted-foreground">
            Supports custom roles &amp; combines Career Profile + Verified Assessments
          </span>
        </div>

        {/* Quick Role Preset Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground mr-1">Quick tracks:</span>
          {ROLE_OPTIONS.slice(0, 6).map((preset) => {
            const active = targetRole.toLowerCase() === preset.toLowerCase();
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setTargetRole(preset)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all duration-200 cursor-pointer ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-background/70 text-muted-foreground hover:text-foreground hover:border-primary/40 hover:-translate-y-0.5"
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className="md:col-span-4 space-y-1.5">
            <label className="text-xs font-semibold">Target Role (or Custom Role)</label>
            <input
              list="roadmap-role-presets"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Full Stack Developer"
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <datalist id="roadmap-role-presets">
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold">Goal Type</label>
            <select
              value={goalType}
              onChange={(e) =>
                setGoalType(
                  e.target.value as "ROLE_TRANSITION" | "UPSKILL" | "JOB_SPECIFIC" | "CUSTOM"
                )
              }
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            >
              <option value="ROLE_TRANSITION">Role Transition</option>
              <option value="UPSKILL">Targeted Upskilling</option>
              <option value="JOB_SPECIFIC">Job-Specific Prep</option>
              <option value="CUSTOM">Custom Plan</option>
            </select>
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-semibold">Hours / Week</label>
            <input
              type="number"
              min={1}
              max={80}
              value={weeklyHoursBudget}
              onChange={(e) => setWeeklyHoursBudget(Number(e.target.value))}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div className="md:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold">Additional Skills (optional)</label>
            <input
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="Git, TypeScript, SQL"
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <input
            value={learningGoals}
            onChange={(e) => setLearningGoals(e.target.value)}
            placeholder="Specific learning goals (optional, e.g. harden REST auth & testing)"
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <input
            value={constraints}
            onChange={(e) => setConstraints(e.target.value)}
            placeholder="Schedule or resource constraints (optional, e.g. free official docs only)"
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs transition-all focus:outline-none focus-visible:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={deterministicOnly}
                onChange={(e) => setDeterministicOnly(e.target.checked)}
                className="rounded border-border text-emerald-600"
              />
              Deterministic scoring skeleton only (skip AI enrichment)
            </label>
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Approximate timelines only — never promises job placement or guaranteed salary.
            </span>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 transition-all duration-200 cursor-pointer"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Generate Roadmap
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
            {notice}
          </div>
        )}
      </form>

      {/* Visual Architecture & Interactive Stage Flow Diagram */}
      <CareerPipelineDiagram
        targetRole={targetRole}
        goalType={goalType}
        weeklyHoursBudget={Number(weeklyHoursBudget) || 8}
      />

      {/* Roadmaps List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            {statusFilter === "ARCHIVED" ? "Archived Roadmaps" : "Your Active & Paused Roadmaps"} ({roadmaps.length})
          </h2>
          <div className="inline-flex rounded-lg border border-border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setStatusFilter("ACTIVE_ALL");
              }}
              className={`rounded px-2.5 py-1 ${
                statusFilter === "ACTIVE_ALL" ? "bg-emerald-600 text-white" : "text-muted-foreground"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setStatusFilter("ARCHIVED");
              }}
              className={`rounded px-2.5 py-1 ${
                statusFilter === "ARCHIVED" ? "bg-emerald-600 text-white" : "text-muted-foreground"
              }`}
            >
              Archived
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-muted-foreground">Loading roadmaps...</div>
        ) : roadmaps.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            No roadmaps in this view yet. Generate one above to start tracking milestones and tasks.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roadmaps.map((rm) => {
              const proj = rm.timelineProjection;
              return (
                <div
                  key={rm.id}
                  className="group rounded-2xl border border-border bg-card p-5 space-y-3 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-primary/45 hover:shadow-lg"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">
                          {rm.title || rm.targetRole}
                        </h3>
                        <p className="text-[11px] text-muted-foreground">
                          v{rm.currentVersion} • {rm.weeklyHoursBudget} hrs/wk • {rm.goalType}
                        </p>
                      </div>
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-[10px] font-semibold">
                        {rm.status}
                      </span>
                    </div>

                    {rm.skillGapSummary && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {rm.skillGapSummary}
                      </p>
                    )}

                    {proj && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between text-[11px]">
                          <span>
                            {proj.completedTasks} / {proj.totalTasks} tasks completed ({proj.completionPercentage}%)
                          </span>
                          <span className="text-muted-foreground">
                            ~{proj.remainingEstimatedHours}h (~{proj.approximateWeeksRemaining}w approx.)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-secondary overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${proj.completionPercentage}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rm.status === "ACTIVE" ? (
                        <button
                          type="button"
                          onClick={() => updateRoadmapStatus(rm.id, "PAUSED")}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                        >
                          <Pause className="h-3 w-3" /> Pause
                        </button>
                      ) : rm.status === "PAUSED" ? (
                        <button
                          type="button"
                          onClick={() => updateRoadmapStatus(rm.id, "ACTIVE")}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                        >
                          <Play className="h-3 w-3" /> Resume
                        </button>
                      ) : null}

                      {rm.status !== "ARCHIVED" ? (
                        <button
                          type="button"
                          onClick={() => updateRoadmapStatus(rm.id, "ARCHIVED")}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                        >
                          <Archive className="h-3 w-3" /> Archive
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateRoadmapStatus(rm.id, "ACTIVE")}
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/40 px-2 py-1 text-[11px] text-emerald-600 hover:bg-emerald-500/10"
                        >
                          <RotateCcw className="h-3 w-3" /> Restore
                        </button>
                      )}

                      <a
                        href={`/api/career-roadmap/${rm.id}/export?format=pdf`}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        <Download className="h-3 w-3" /> PDF
                      </a>
                      <a
                        href={`/api/career-roadmap/${rm.id}/export?format=csv`}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        <Download className="h-3 w-3" /> CSV
                      </a>

                      {confirmDeleteId === rm.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => deleteRoadmap(rm.id)}
                            className="rounded bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-border px-2 py-1 text-[10px]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rm.id)}
                          aria-label={`Delete roadmap ${rm.targetRole}`}
                          className="rounded p-1 text-rose-600 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <Link
                      href={`/dashboard/career-roadmap/${rm.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Open Tracker <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
