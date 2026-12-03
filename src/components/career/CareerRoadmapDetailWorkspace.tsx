"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  AlertTriangle,
  Ban,
  FolderGit2,
  MessageSquare,
} from "lucide-react";
import { RoadmapPhaseFlowDiagram } from "./RoadmapVisualFlow";

interface ResourceDto {
  title: string;
  url: string;
  isFree: boolean;
  provider: string;
}

interface TaskDto {
  id: string;
  phaseId: string;
  title: string;
  description: string;
  skillSlug: string | null;
  taskType: string;
  status: "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "COMPLETED";
  estimatedHours: number;
  actualHoursSpent: number;
  dueDate: string | null;
  blockerNote: string | null;
  userNotes: string | null;
  completionCriteria: string | null;
  deliverable: string | null;
  resources: ResourceDto[] | null;
}

interface PhaseDto {
  id: string;
  phaseOrder: number;
  phaseKey: string;
  title: string;
  description: string;
  status: string;
  tasks: TaskDto[];
}

interface AdaptationProposalDto {
  id: string;
  triggerType: string;
  title: string;
  reason: string;
  previewDiff: {
    beforeSummary: string;
    afterSummary: string;
  };
}

interface RoadmapDetailDto {
  id: string;
  title: string | null;
  targetRole: string;
  status: string;
  currentVersion: number;
  weeklyHoursBudget: number;
  skillGapSummary: string | null;
  projectSuggestions: Array<{
    title: string;
    objective?: string;
    skillsPracticed?: string[];
    requiredFeatures?: string[];
    testingRequirements?: string[];
    deploymentAndDocs?: string[];
    competenceEvidence?: string;
    outcome?: string;
  }>;
  interviewPrepPlan?: {
    focusTopics?: Array<{ topic: string; reason: string; samplePrompts: string[] }>;
    practiceExercises?: string[];
    mockInterviewAdvice?: string;
  } | null;
  phases: PhaseDto[];
  versions: Array<{ id: string; versionNumber: number; changeSummary: string | null; createdAt: string }>;
  events: Array<{ id: string; eventType: string; details: string | null; hoursLogged: number | null; createdAt: string }>;
}

interface TimelineDto {
  totalTasks: number;
  completedTasks: number;
  blockedTasks: number;
  completionPercentage: number;
  remainingEstimatedHours: number;
  loggedHours: number;
  approximateWeeksRemaining: number;
  approximateCompletionDateIso: string;
  disclaimer: string;
}

export default function CareerRoadmapDetailWorkspace({
  roadmapId,
}: {
  roadmapId: string;
}) {
  const [activeTab, setActiveTab] = useState<"tasks" | "projects" | "interview" | "versions">("tasks");
  const [roadmap, setRoadmap] = useState<RoadmapDetailDto | null>(null);
  const [timeline, setTimeline] = useState<TimelineDto | null>(null);
  const [proposals, setProposals] = useState<AdaptationProposalDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPhasesForRegen, setSelectedPhasesForRegen] = useState<string[]>([]);
  const [regenerating, setRegenerating] = useState(false);
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [editingBlocker, setEditingBlocker] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRoadmap = useCallback(async () => {
    try {
      const res = await fetch(`/api/career-roadmap/${roadmapId}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Unable to load roadmap details.");
        return;
      }
      setRoadmap(json.roadmap);
      setTimeline(json.timelineProjection);
      setProposals(json.adaptationProposals || []);

      const notesMap: Record<string, string> = {};
      const blockerMap: Record<string, string> = {};
      for (const phase of (json.roadmap?.phases || []) as PhaseDto[]) {
        for (const t of phase.tasks) {
          notesMap[t.id] = t.userNotes || "";
          blockerMap[t.id] = t.blockerNote || "";
        }
      }
      setEditingNotes(notesMap);
      setEditingBlocker(blockerMap);
    } catch {
      setError("Network error loading roadmap.");
    } finally {
      setLoading(false);
    }
  }, [roadmapId]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/career-roadmap/${roadmapId}`);
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load roadmap details.");
          return;
        }
        setRoadmap(json.roadmap);
        setTimeline(json.timelineProjection);
        setProposals(json.adaptationProposals || []);

        const notesMap: Record<string, string> = {};
        const blockerMap: Record<string, string> = {};
        for (const phase of (json.roadmap?.phases || []) as PhaseDto[]) {
          for (const t of phase.tasks) {
            notesMap[t.id] = t.userNotes || "";
            blockerMap[t.id] = t.blockerNote || "";
          }
        }
        setEditingNotes(notesMap);
        setEditingBlocker(blockerMap);
      } catch {
        if (active) setError("Network error loading roadmap.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [roadmapId]);

  async function patchTask(
    taskId: string,
    payload: {
      status?: TaskDto["status"];
      userNotes?: string;
      blockerNote?: string;
      logHoursDelta?: number;
      estimatedHours?: number;
      dueDate?: string | null;
    }
  ) {
    setError(null);
    const res = await fetch(`/api/career-roadmap/${roadmapId}/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to update task.");
      return;
    }
    if (json.timelineProjection) setTimeline(json.timelineProjection);
    await loadRoadmap();
  }

  async function handleAdaptation(proposalId: string, decision: "APPROVE" | "DISMISS") {
    const res = await fetch(`/api/career-roadmap/${roadmapId}/adaptations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposalId, decision }),
    });
    if (res.ok) {
      setBanner(
        decision === "APPROVE"
          ? "Roadmap updated with your approved adaptation."
          : "Adaptation dismissed."
      );
      await loadRoadmap();
    }
  }

  async function handleRegenerate(deterministicOnly: boolean) {
    setRegenerating(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/career-roadmap/${roadmapId}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phaseKeys:
            selectedPhasesForRegen.length > 0 ? selectedPhasesForRegen : undefined,
          deterministicOnly,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Regeneration failed (existing roadmap preserved).");
        return;
      }
      setBanner(`Regenerated to v${json.version} while preserving completed tasks & your notes.`);
      await loadRoadmap();
    } finally {
      setRegenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="p-8 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        Loading interactive roadmap workspace...
      </div>
    );
  }

  if (!roadmap) {
    return (
      <div className="p-8 space-y-3 text-sm">
        <p className="text-rose-600">{error || "Roadmap not found."}</p>
        <Link href="/dashboard/career-roadmap" className="text-emerald-600 underline">
          Back to Roadmaps
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <Link
            href="/dashboard/career-roadmap"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Roadmaps
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">
            {roadmap.title || roadmap.targetRole}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Version v{roadmap.currentVersion} • {roadmap.status} • Budget: {roadmap.weeklyHoursBudget} hrs/week
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/career-roadmap/${roadmap.id}/export?format=csv`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
          <a
            href={`/api/career-roadmap/${roadmap.id}/export?format=pdf`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            Export PDF
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {banner && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {banner}
        </div>
      )}

      {/* Timeline & Progress Strip */}
      {timeline && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-2.5">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
            <div>
              <p className="text-muted-foreground">Progress</p>
              <p className="text-lg font-bold text-emerald-600">
                {timeline.completionPercentage}% ({timeline.completedTasks}/{timeline.totalTasks})
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Remaining Hours</p>
              <p className="text-lg font-bold">{timeline.remainingEstimatedHours}h</p>
            </div>
            <div>
              <p className="text-muted-foreground">Actual Logged</p>
              <p className="text-lg font-bold text-cyan-600">{timeline.loggedHours}h</p>
            </div>
            <div>
              <p className="text-muted-foreground">Blocked Tasks</p>
              <p className="text-lg font-bold text-rose-600">{timeline.blockedTasks}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Approx. Horizon</p>
              <p className="text-sm font-bold">
                ~{timeline.approximateWeeksRemaining} wks ({new Date(timeline.approximateCompletionDateIso).toLocaleDateString()})
              </p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">{timeline.disclaimer}</p>
        </div>
      )}

      {/* Progress-Driven Adaptations Banner (requires explicit approval) */}
      {proposals.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Suggested Roadmap Adaptations Based on Your Assessments & Activity
          </p>
          <div className="space-y-2">
            {proposals.map((prop) => (
              <div
                key={prop.id}
                className="rounded-lg border border-border bg-card p-3 text-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1 max-w-2xl">
                  <p className="font-semibold">{prop.title}</p>
                  <p className="text-muted-foreground">{prop.reason}</p>
                  <p className="text-[11px]">
                    <strong>Before:</strong> {prop.previewDiff.beforeSummary} →{" "}
                    <strong>After:</strong> {prop.previewDiff.afterSummary}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdaptation(prop.id, "APPROVE")}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Approve Change
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdaptation(prop.id, "DISMISS")}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visual Phase Progression Flow */}
      <RoadmapPhaseFlowDiagram
        phases={roadmap.phases}
        onSelectPhase={(phaseId) => {
          setActiveTab("tasks");
          setTimeout(() => {
            document
              .getElementById(`phase-${phaseId}`)
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 50);
        }}
      />

      {/* Sub-navigation Tabs */}
      <div className="inline-flex rounded-xl border border-border bg-card p-1 gap-1 flex-wrap">
        {[
          { key: "tasks" as const, label: `Phases & Tasks (${roadmap.phases.length})` },
          { key: "projects" as const, label: `Portfolio Projects (${roadmap.projectSuggestions.length})` },
          { key: "interview" as const, label: "Interview Prep" },
          { key: "versions" as const, label: `Versions (v${roadmap.currentVersion}) & Regenerate` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
              activeTab === tab.key
                ? "bg-emerald-600 text-white"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "tasks" && (
        <div className="space-y-5">
          {roadmap.phases.map((phase) => (
            <div
              key={phase.id}
              id={`phase-${phase.id}`}
              className="rounded-2xl border border-border bg-card p-5 space-y-4 transition-all duration-300 hover:border-primary/35 hover:shadow-md scroll-mt-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-sm font-bold">{phase.title}</h2>
                  <p className="text-xs text-muted-foreground">{phase.description}</p>
                </div>
                <span className="rounded-full border border-border px-2.5 py-0.5 text-[10px] font-semibold">
                  {phase.status}
                </span>
              </div>

              <div className="space-y-3">
                {phase.tasks.map((task) => {
                  const isDone = task.status === "COMPLETED";
                  const isBlocked = task.status === "BLOCKED";
                  return (
                    <div
                      key={task.id}
                      className={`rounded-lg border p-4 space-y-3 ${
                        isDone
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : isBlocked
                          ? "border-rose-500/40 bg-rose-500/5"
                          : "border-border bg-background/40"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              patchTask(task.id, {
                                status: isDone ? "NOT_STARTED" : "COMPLETED",
                              })
                            }
                            aria-label={isDone ? `Reopen ${task.title}` : `Complete ${task.title}`}
                            className="mt-0.5 text-emerald-600 hover:opacity-80 cursor-pointer"
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <Circle className="h-5 w-5 text-muted-foreground" />
                            )}
                          </button>
                          <div className="space-y-1">
                            <p
                              className={`text-sm font-semibold ${
                                isDone ? "line-through text-muted-foreground" : ""
                              }`}
                            >
                              {task.title}
                            </p>
                            <p className="text-xs text-muted-foreground">{task.description}</p>
                            {task.completionCriteria && (
                              <p className="text-[11px] text-muted-foreground">
                                <strong>Completion criteria:</strong> {task.completionCriteria}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded bg-muted px-2 py-0.5">
                            {task.taskType}
                          </span>
                          <span className="rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 px-2 py-0.5">
                            {task.estimatedHours}h est • {task.actualHoursSpent}h logged
                          </span>
                          <button
                            type="button"
                            onClick={() => patchTask(task.id, { logHoursDelta: 1 })}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 hover:bg-muted"
                          >
                            <Clock className="h-3 w-3" /> +1h
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              patchTask(task.id, {
                                status: isBlocked ? "IN_PROGRESS" : "BLOCKED",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-rose-600 hover:bg-rose-500/10"
                          >
                            <Ban className="h-3 w-3" /> {isBlocked ? "Unblock" : "Block"}
                          </button>
                        </div>
                      </div>

                      {/* Official Documentation Resources */}
                      {Array.isArray(task.resources) && task.resources.length > 0 && (
                        <div className="flex flex-wrap gap-2 pl-7">
                          {task.resources.map((res) => (
                            <a
                              key={res.url}
                              href={res.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[11px] text-cyan-700 dark:text-cyan-300 hover:underline"
                            >
                              {res.title} ({res.isFree ? "Free Docs" : "Paid"})
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Personal Notes + Blocker Note */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pl-7">
                        <div className="flex gap-1.5">
                          <input
                            value={editingNotes[task.id] ?? ""}
                            onChange={(e) =>
                              setEditingNotes((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            placeholder="Personal study notes..."
                            className="flex-1 rounded border border-border bg-card px-2.5 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              patchTask(task.id, { userNotes: editingNotes[task.id] ?? "" })
                            }
                            className="rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                          >
                            Save Note
                          </button>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            value={editingBlocker[task.id] ?? ""}
                            onChange={(e) =>
                              setEditingBlocker((prev) => ({
                                ...prev,
                                [task.id]: e.target.value,
                              }))
                            }
                            placeholder="Blocker note (optional)..."
                            className="flex-1 rounded border border-border bg-card px-2.5 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              patchTask(task.id, {
                                blockerNote: editingBlocker[task.id] ?? "",
                              })
                            }
                            className="rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                          >
                            Save Blocker
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "projects" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roadmap.projectSuggestions.map((proj, idx) => (
            <div key={`${proj.title}-${idx}`} className="rounded-xl border border-border bg-card p-5 space-y-3">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-emerald-600" />
                {proj.title}
              </h3>
              <p className="text-xs text-muted-foreground">{proj.objective || proj.outcome}</p>
              {Array.isArray(proj.skillsPracticed) && (
                <div className="flex flex-wrap gap-1.5">
                  {proj.skillsPracticed.map((s) => (
                    <span key={s} className="rounded bg-muted px-2 py-0.5 text-[10px]">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              {Array.isArray(proj.requiredFeatures) && (
                <div className="text-xs space-y-1">
                  <p className="font-semibold">Required Features</p>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                    {proj.requiredFeatures.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              {Array.isArray(proj.testingRequirements) && (
                <div className="text-xs space-y-1">
                  <p className="font-semibold">Testing Requirements</p>
                  <ul className="list-disc pl-4 text-muted-foreground space-y-0.5">
                    {proj.testingRequirements.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {activeTab === "interview" && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              Targeted Interview Preparation Topics
            </h2>
            <Link
              href="/dashboard/interview-coach"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Launch Mock Interview Coach
            </Link>
          </div>
          {(roadmap.interviewPrepPlan?.focusTopics || []).map((t) => (
            <div key={t.topic} className="rounded-lg border border-border p-3.5 text-xs space-y-1.5">
              <p className="font-semibold">{t.topic}</p>
              <p className="text-muted-foreground">{t.reason}</p>
              <ul className="list-disc pl-4 space-y-0.5">
                {(t.samplePrompts || []).map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === "versions" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="text-sm font-semibold">Selective Phase Regeneration</h2>
            <p className="text-xs text-muted-foreground">
              Select specific phases to refresh (or leave empty for all phases). Completed tasks and your personal notes are preserved automatically.
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {roadmap.phases.map((p) => (
                <label key={p.phaseKey} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedPhasesForRegen.includes(p.phaseKey)}
                    onChange={() =>
                      setSelectedPhasesForRegen((prev) =>
                        prev.includes(p.phaseKey)
                          ? prev.filter((k) => k !== p.phaseKey)
                          : [...prev, p.phaseKey]
                      )
                    }
                    className="rounded border-border text-emerald-600"
                  />
                  <span>{p.phaseKey}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={regenerating}
                onClick={() => handleRegenerate(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Regenerate (AI + Deterministic)
              </button>
              <button
                type="button"
                disabled={regenerating}
                onClick={() => handleRegenerate(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3.5 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Deterministic Refresh Only
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Version Snapshot History</h2>
            {roadmap.versions.map((v) => (
              <div key={v.id} className="rounded-lg border border-border p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>Version v{v.versionNumber}</span>
                  <span className="text-muted-foreground">
                    {new Date(v.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-muted-foreground">{v.changeSummary}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
