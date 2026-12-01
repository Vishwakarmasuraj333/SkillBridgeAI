"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Play,
  Loader2,
  Link2,
  History,
  BookOpen,
} from "lucide-react";

interface AssessmentData {
  role: string;
  availableRoles: string[];
  coveragePercentage: number;
  verifiedCount: number;
  totalBenchmarkSkills: number;
  evidence: Array<{ skill: string; skillSlug: string; verified: boolean; sources: string[] }>;
  dataSourcesCount: { resumes: number; analyses: number; githubScans: number; assessments?: number };
  sessions?: Array<{
    id: string;
    skillSlug: string;
    assessmentMode: string;
    scorePct: number | null;
    derivedProficiency: number | null;
    weakTopics: string[];
    artifactUrl: string | null;
    createdAt: string;
  }>;
  questionBankSkills?: Array<{ slug: string; canonicalName: string; category: string }>;
}

interface QuestionItem {
  id: string;
  skillSlug: string;
  mode: string;
  difficulty: string;
  topic: string;
  prompt: string;
  options: string[];
}

interface GradedResponse {
  scorePct: number;
  derivedProficiency: number;
  correctCount: number;
  totalQuestions: number;
  weakTopics: string[];
  results: Array<{
    questionId: string;
    prompt: string;
    isCorrect: boolean;
    selectedOptionIndex: number | null;
    correctOptionIndex: number;
    explanation: string;
  }>;
}

export default function SkillAssessmentPage() {
  const [activeTab, setActiveTab] = useState<"quiz" | "project" | "coverage">("quiz");
  const [role, setRole] = useState("Full Stack Software Developer");
  const [data, setData] = useState<AssessmentData | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedSkill, setSelectedSkill] = useState("typescript");
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [gradingResult, setGradingResult] = useState<GradedResponse | null>(null);

  const [artifactUrl, setArtifactUrl] = useState("");
  const [artifactSummary, setArtifactSummary] = useState("");
  const [submittingArtifact, setSubmittingArtifact] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchOverview = useCallback(async (roleName: string) => {
    try {
      const res = await fetch(`/api/skill-assessment?role=${encodeURIComponent(roleName)}`);
      const json = (await res.json()) as AssessmentData;
      if (res.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const paramSkill =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("skill")
            : null;
        if (paramSkill && active) setSelectedSkill(paramSkill);

        const res = await fetch(`/api/skill-assessment?role=${encodeURIComponent(role)}`);
        const json = (await res.json()) as AssessmentData;
        if (active && res.ok) setData(json);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [role]);

  async function startAssessment(skillSlug: string) {
    setLoadingQuiz(true);
    setGradingResult(null);
    setErrorMsg(null);
    setFeedbackMsg(null);
    setAnswers({});
    try {
      const res = await fetch(
        `/api/skill-assessment?action=questions&skillSlug=${encodeURIComponent(skillSlug)}`
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Unable to load assessment questions.");
        return;
      }
      setQuestions(json.questions || []);
    } catch {
      setErrorMsg("Network error loading assessment questions.");
    } finally {
      setLoadingQuiz(false);
    }
  }

  async function submitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (questions.length === 0) return;
    setSubmittingQuiz(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/skill-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "MIXED",
          skillSlug: selectedSkill,
          roleTitle: role,
          answers: questions.map((q) => ({
            questionId: q.id,
            selectedOptionIndex: q.id in answers ? answers[q.id] : null,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Unable to grade assessment.");
        return;
      }
      setGradingResult(json.grading);
      setFeedbackMsg(
        `Assessment scored ${json.grading.scorePct}% (Level ${json.grading.derivedProficiency}/5 persisted to Skill Evidence).`
      );
      await fetchOverview(role);
    } catch {
      setErrorMsg("Network error submitting assessment.");
    } finally {
      setSubmittingQuiz(false);
    }
  }

  async function submitProjectEvidence(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingArtifact(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/skill-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "PROJECT_EVIDENCE",
          skillSlug: selectedSkill,
          roleTitle: role,
          artifactUrl,
          summaryNote: artifactSummary,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Failed to save project evidence.");
        return;
      }
      setArtifactUrl("");
      setArtifactSummary("");
      setFeedbackMsg("Verified project link recorded to Skill Evidence (Level 3).");
      await fetchOverview(role);
    } catch {
      setErrorMsg("Network error saving project evidence.");
    } finally {
      setSubmittingArtifact(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-6 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2.5">
            <Award className="h-6 w-6 text-emerald-600" />
            <span>Competency Assessment & Evidence Center</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Run deterministic MCQ/scenario assessments, link project repositories, and inspect explanations backed by your stored records.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-card p-1 gap-1">
          {[
            { key: "quiz" as const, label: "1. Skill Quiz & Scenarios" },
            { key: "project" as const, label: "2. Project Evidence" },
            { key: "coverage" as const, label: "3. Role Coverage & History" },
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
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}
      {feedbackMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {feedbackMsg}
        </div>
      )}

      {activeTab === "quiz" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-border bg-card p-4 flex flex-wrap items-end justify-between gap-4">
            <div className="flex-1 min-w-[220px] space-y-1">
              <label className="text-xs font-medium">Select Competency to Assess</label>
              <select
                value={selectedSkill}
                onChange={(e) => setSelectedSkill(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
              >
                {(data?.questionBankSkills || [
                  { slug: "typescript", canonicalName: "TypeScript", category: "FRONTEND" },
                  { slug: "react", canonicalName: "React", category: "FRONTEND" },
                  { slug: "nextjs", canonicalName: "Next.js", category: "FRONTEND" },
                  { slug: "sql", canonicalName: "SQL & Relational Modeling", category: "DATABASE" },
                  { slug: "python", canonicalName: "Python", category: "BACKEND" },
                  { slug: "authentication-security", canonicalName: "Authentication & App Security", category: "SECURITY" },
                  { slug: "docker", canonicalName: "Docker & Containers", category: "DEVOPS" },
                ]).map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.canonicalName} ({s.category})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={loadingQuiz}
              onClick={() => startAssessment(selectedSkill)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {loadingQuiz ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Load Assessment Questions
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            Note: Questions evaluate conceptual understanding and real-world engineering scenarios deterministically. Arbitrary submitted source code is never executed directly in this browser/app environment.
          </p>

          {questions.length > 0 && !gradingResult && (
            <form onSubmit={submitQuiz} className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Question {idx + 1} • {q.topic}
                    </span>
                    <span className="rounded bg-muted px-2 py-0.5">
                      {q.mode} • {q.difficulty}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{q.prompt}</p>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={`${q.id}-${optIdx}`}
                        className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                          answers[q.id] === optIdx
                            ? "border-emerald-500 bg-emerald-500/10"
                            : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === optIdx}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className="mt-0.5 text-emerald-600"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingQuiz}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  {submittingQuiz ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  Submit & Calculate Score
                </button>
              </div>
            </form>
          )}

          {gradingResult && (
            <div className="rounded-xl border border-border bg-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
                <div>
                  <h2 className="text-base font-bold">
                    Score: {gradingResult.scorePct}% ({gradingResult.correctCount}/{gradingResult.totalQuestions} correct)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Derived Proficiency: Level {gradingResult.derivedProficiency} / 5
                    {gradingResult.weakTopics.length > 0
                      ? ` • Areas for practice: ${gradingResult.weakTopics.join(", ")}`
                      : " • All evaluated topics answered correctly!"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link
                    href="/dashboard/skill-gap"
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    View Updated Skill Gaps
                  </Link>
                </div>
              </div>

              <div className="space-y-3">
                {gradingResult.results.map((r) => (
                  <div
                    key={r.questionId}
                    className={`rounded-lg border p-3.5 text-xs space-y-1.5 ${
                      r.isCorrect
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-rose-500/30 bg-rose-500/5"
                    }`}
                  >
                    <p className="font-semibold flex items-center gap-1.5">
                      {r.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      {r.prompt}
                    </p>
                    <p className="text-muted-foreground">
                      <BookOpen className="h-3 w-3 inline mr-1" />
                      Explanation: {r.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "project" && (
        <form
          onSubmit={submitProjectEvidence}
          className="rounded-xl border border-border bg-card p-5 space-y-4 max-w-2xl"
        >
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Link2 className="h-4 w-4 text-emerald-600" />
            Submit Practical Project / Repository Evidence
          </h2>
          <p className="text-xs text-muted-foreground">
            Link a real project repository or documented engineering deliverable to verify applied proficiency cleanly without fabricating test metrics.
          </p>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Demonstrated Skill</label>
            <select
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
            >
              {(data?.questionBankSkills || []).map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.canonicalName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Project / Repository / PR URL (https://)</label>
            <input
              type="url"
              required
              value={artifactUrl}
              onChange={(e) => setArtifactUrl(e.target.value)}
              placeholder="https://github.com/username/project-repo"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Evidence & Verification Summary</label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={artifactSummary}
              onChange={(e) => setArtifactSummary(e.target.value)}
              placeholder="Explain architecture choices, test coverage, and how you used this skill..."
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submittingArtifact}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {submittingArtifact ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Save Verified Project Evidence
          </button>
        </form>
      )}

      {activeTab === "coverage" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-sm font-semibold">Role Benchmark Evidence Overview</h2>
            <select
              aria-label="Target role benchmark"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-medium"
            >
              {(data?.availableRoles || [
                "Full Stack Software Developer",
                "Backend & API Engineer",
                "ML / Data Science Engineer",
                "Frontend React Engineer",
              ]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {loading || !data ? (
            <div className="p-6 rounded-xl bg-card border border-border text-xs text-muted-foreground">
              Loading benchmark coverage...
            </div>
          ) : (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-card border border-border space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase font-semibold">Role Coverage</p>
                    <p className="text-2xl font-extrabold text-emerald-600">{data.coveragePercentage}%</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Verified {data.verifiedCount} / {data.totalBenchmarkSkills} benchmark skills across {data.dataSourcesCount.resumes} resume(s), {data.dataSourcesCount.githubScans} GitHub scan(s), and {data.dataSourcesCount.assessments ?? 0} assessment(s).
                  </p>
                </div>
                <div className="h-2 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${data.coveragePercentage}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.evidence.map((item) => (
                  <div
                    key={item.skill}
                    className="rounded-xl border border-border bg-card p-3.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold">{item.skill}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.sources.length > 0 ? item.sources.join(" • ") : "No evidence recorded yet"}
                      </p>
                    </div>
                    {item.verified ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSkill(item.skillSlug);
                          setActiveTab("quiz");
                          startAssessment(item.skillSlug);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] hover:bg-muted"
                      >
                        Assess <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Assessment History */}
              <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <History className="h-4 w-4 text-muted-foreground" />
                  Assessment Session History ({data.sessions?.length || 0})
                </h3>
                {!data.sessions || data.sessions.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No assessment sessions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.sessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold">{s.skillSlug}</span> • {s.assessmentMode}
                          {Array.isArray(s.weakTopics) && s.weakTopics.length > 0 && (
                            <span className="text-muted-foreground">
                              {" "}
                              • Review: {s.weakTopics.join(", ")}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-emerald-600">
                            {s.scorePct ?? 0}% (L{s.derivedProficiency ?? 1})
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(s.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
