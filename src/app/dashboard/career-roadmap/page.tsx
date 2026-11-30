"use client";

import { useEffect, useState } from "react";
import { Compass, Loader2, CheckCircle2, Circle, AlertCircle, Sparkles } from "lucide-react";

interface Milestone {
  id: string;
  weekNumber: number;
  title: string;
  description: string;
  category: string;
  isCompleted: boolean;
}

interface Roadmap {
  id: string;
  targetRole: string;
  skillGapSummary: string | null;
  missingSkills: string[];
  projectSuggestions: Array<{ title: string; skillsPracticed: string[]; outcome: string }>;
  milestones: Milestone[];
  createdAt: string;
}

export default function CareerRoadmapPage() {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [targetRole, setTargetRole] = useState("Full Stack Software Developer");
  const [skillsInput, setSkillsInput] = useState("JavaScript, React, SQL, Git");
  const [learningGoals, setLearningGoals] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/career-roadmap");
        const data = (await res.json()) as { roadmaps?: Roadmap[] };
        if (active && res.ok) setRoadmaps(data.roadmaps || []);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const currentSkills = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/career-roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetRole, currentSkills, learningGoals }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to generate roadmap.");
      setRoadmaps((prev) => [data.roadmap, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create roadmap.");
    } finally {
      setCreating(false);
    }
  };

  const toggleMilestone = async (roadmapId: string, milestone: Milestone) => {
    const nextState = !milestone.isCompleted;
    const res = await fetch(`/api/career-roadmap/${roadmapId}/milestones/${milestone.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isCompleted: nextState }),
    });
    if (res.ok) {
      setRoadmaps((prev) =>
        prev.map((rm) =>
          rm.id !== roadmapId
            ? rm
            : {
                ...rm,
                milestones: rm.milestones.map((m) =>
                  m.id === milestone.id ? { ...m, isCompleted: nextState } : m
                ),
              }
        )
      );
    }
  };

  return (
    <div className="space-y-8 text-foreground">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <Compass className="h-7 w-7 text-primary" />
          <span>Career Roadmap &amp; Milestone Tracker</span>
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Generate structured weekly learning milestones and project ideas tailored to your target role (educational guidance, not a guarantee of employment).
        </p>
      </div>

      <form onSubmit={handleCreate} className="p-6 rounded-2xl bg-card border border-border space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="rm-role" className="text-xs font-semibold text-muted-foreground">Target Job Role</label>
            <input
              id="rm-role"
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="rm-skills" className="text-xs font-semibold text-muted-foreground">Current Skills (comma-separated)</label>
            <input
              id="rm-skills"
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="rm-goals" className="text-xs font-semibold text-muted-foreground">Learning Goals (optional)</label>
          <input
            id="rm-goals"
            type="text"
            value={learningGoals}
            onChange={(e) => setLearningGoals(e.target.value)}
            placeholder="e.g., Prepare for backend system design and build tested FastAPI services"
            className="w-full h-11 px-3.5 rounded-xl border border-input bg-background text-sm"
          />
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold cursor-pointer disabled:opacity-50"
        >
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{creating ? "Generating Roadmap..." : "Generate Roadmap"}</span>
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading roadmaps...</p>
      ) : roadmaps.length === 0 ? (
        <div className="p-8 rounded-2xl bg-card border border-dashed border-border text-center text-sm text-muted-foreground">
          No career roadmaps saved yet.
        </div>
      ) : (
        <div className="space-y-6">
          {roadmaps.map((rm) => {
            const completed = rm.milestones.filter((m) => m.isCompleted).length;
            const total = rm.milestones.length || 1;
            const pct = Math.round((completed / total) * 100);
            return (
              <div key={rm.id} className="p-6 rounded-2xl bg-card border border-border space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold">{rm.targetRole}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{rm.skillGapSummary}</p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    {completed}/{rm.milestones.length} Milestones ({pct}%)
                  </span>
                </div>

                <div className="space-y-2.5">
                  {rm.milestones.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMilestone(rm.id, m)}
                      className="w-full text-left p-4 rounded-xl border border-border bg-background/60 hover:border-primary/40 flex items-start gap-3 cursor-pointer transition-colors"
                    >
                      {m.isCompleted ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className={`text-sm font-semibold ${m.isCompleted ? "line-through text-muted-foreground" : ""}`}>
                          Week {m.weekNumber}: {m.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">{m.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
