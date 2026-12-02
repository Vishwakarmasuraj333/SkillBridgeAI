"use client";

import { useState, useEffect, useCallback } from "react";
import {
  GraduationCap,
  Loader2,
  AlertCircle,
  ChevronDown,
  Sparkles,
  Eye,
  Info,
  Clock,
  Send,
  CheckCircle2,
  Play,
  Pause,
  RotateCcw,
} from "lucide-react";

interface Resume {
  id: string;
  filename: string;
}

interface Question {
  question: string;
  type: string;
  sampleAnswer: string;
}

interface SavedAnswer {
  id: string;
  questionIndex: number;
  userAnswer: string;
  score: number | null;
  followUpQuestion?: string | null;
  feedback?: {
    strengths?: string[];
    improvements?: string[];
  } | null;
}

interface InterviewResult {
  id: string;
  role: string;
  level: string;
  focusType?: string;
  questionCount?: number;
  timeLimitMinutes?: number;
  questions: Question[];
  answers?: SavedAnswer[];
  createdAt?: string;
  isMock?: boolean;
}

export default function InterviewCoachPage() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState("");
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("Intermediate");
  const [focusType, setFocusType] = useState("Mixed");
  const [questionCount, setQuestionCount] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);

  const [loading, setLoading] = useState(false);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [interview, setInterview] = useState<InterviewResult | null>(null);
  const [error, setError] = useState("");
  const [visibleAnswers, setVisibleAnswers] = useState<Record<number, boolean>>({});

  // Practice answer & feedback state
  const [draftAnswers, setDraftAnswers] = useState<Record<number, string>>({});
  const [evaluatingIdx, setEvaluatingIdx] = useState<number | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, SavedAnswer>>({});

  // Timer state
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const [previousSessions, setPreviousSessions] = useState<InterviewResult[]>([]);

  const fetchSessions = useCallback(async () => {
    try {
      const response = await fetch("/api/interview");
      const data = (await response.json()) as {
        sessions?: Array<{
          id: string;
          role?: string;
          level?: string;
          focusType?: string;
          questionCount?: number;
          timeLimitMinutes?: number;
          createdAt?: string;
          questions: Question[] | string;
          answers?: SavedAnswer[];
        }>;
      };
      if (response.ok) {
        const mapped: InterviewResult[] = (data.sessions || []).map((s) => ({
          id: s.id,
          role: s.role || "Target Role",
          level: s.level || "Intermediate",
          focusType: s.focusType || "Mixed",
          questionCount: s.questionCount,
          timeLimitMinutes: s.timeLimitMinutes,
          createdAt: s.createdAt,
          questions: typeof s.questions === "string" ? (JSON.parse(s.questions) as Question[]) : s.questions,
          answers: s.answers || [],
        }));
        setPreviousSessions(mapped);
      }
    } catch (err) {
      console.error("Failed to load interview sessions:", err);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/resumes");
        const data = (await response.json()) as { resumes?: Resume[] };
        if (active && response.ok) {
          const list = data.resumes || [];
          setResumes(list);
          if (list.length > 0) setSelectedResumeId(list[0].id);
        }
      } catch (err) {
        console.error("Failed to load resumes:", err);
      } finally {
        if (active) setLoadingResumes(false);
      }
      if (active) await fetchSessions();
    })();
    return () => {
      active = false;
    };
  }, [fetchSessions]);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!selectedResumeId) {
      setError("Please select a resume.");
      return;
    }

    if (!role.trim()) {
      setError("Please specify the target job role.");
      return;
    }

    setLoading(true);
    setInterview(null);
    setVisibleAnswers({});
    setFeedbackMap({});
    setDraftAnswers({});

    try {
      const response = await fetch("/api/interview/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeId: selectedResumeId,
          role,
          level,
          type: focusType,
          questionCount,
          timeLimitMinutes,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        interview?: InterviewResult;
      };

      if (!response.ok || !data.interview) {
        throw new Error(data.error || "Failed to generate interview questions.");
      }

      const rawQ = data.interview.questions;
      const resultSession: InterviewResult = {
        ...data.interview,
        questions: typeof rawQ === "string" ? (JSON.parse(rawQ) as Question[]) : rawQ,
      };

      setInterview(resultSession);
      setSecondsRemaining((resultSession.timeLimitMinutes || timeLimitMinutes) * 60);
      setTimerRunning(false);
      void fetchSessions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred during generation.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitPracticeAnswer = async (index: number, questionText: string) => {
    if (!interview) return;
    const answerText = (draftAnswers[index] || "").trim();
    if (answerText.length < 10) {
      setError("Please write at least 10 characters before requesting rubric feedback.");
      return;
    }

    setEvaluatingIdx(index);
    setError("");
    try {
      const res = await fetch("/api/interview/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: interview.id,
          questionIndex: index,
          questionText,
          userAnswer: answerText,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        answer?: SavedAnswer;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || "Failed to evaluate answer.");
      }
      setFeedbackMap((prev) => ({ ...prev, [index]: data.answer as SavedAnswer }));
      void fetchSessions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to evaluate answer.");
    } finally {
      setEvaluatingIdx(null);
    }
  };

  const toggleAnswer = (index: number) => {
    setVisibleAnswers((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const handleSelectPrevious = (session: InterviewResult) => {
    setInterview(session);
    setVisibleAnswers({});
    setError("");
    const hydrated: Record<number, SavedAnswer> = {};
    const drafts: Record<number, string> = {};
    for (const ans of session.answers || []) {
      if (!(ans.questionIndex in hydrated)) {
        hydrated[ans.questionIndex] = ans;
        drafts[ans.questionIndex] = ans.userAnswer;
      }
    }
    setFeedbackMap(hydrated);
    setDraftAnswers(drafts);
    setSecondsRemaining((session.timeLimitMinutes || 15) * 60);
    setTimerRunning(false);
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-8 text-foreground transition-colors duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">AI Interview &amp; Viva Coach</h1>
        <p className="text-muted-foreground mt-1">
          Configure role-specific technical, HR, behavioral, or project-viva interviews and practice answers for rubric feedback.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-6">
          <div className="p-6 rounded-2xl bg-card border border-border shadow-md">
            <form onSubmit={handleGenerate} className="space-y-5">
              {error && (
                <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3.5 flex gap-2.5 text-xs text-destructive items-start">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1.5">
                  Select Your Resume
                </label>
                {loadingResumes ? (
                  <div className="h-11 w-full bg-secondary/50 border border-border animate-pulse rounded-xl" />
                ) : resumes.length === 0 ? (
                  <div className="h-11 border border-dashed border-border rounded-xl px-4 flex items-center justify-between text-sm text-muted-foreground">
                    <span>No resumes uploaded yet</span>
                    <a href="/dashboard/resume-upload" className="text-primary hover:underline text-xs font-semibold">
                      Upload here
                    </a>
                  </div>
                ) : (
                  <select
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                    disabled={loading}
                    className="block w-full h-11 rounded-xl border border-input bg-background/50 px-3.5 text-sm text-foreground focus:border-primary focus:outline-none"
                  >
                    {resumes.map((resume) => (
                      <option key={resume.id} value={resume.id} className="bg-card text-foreground">
                        {resume.filename}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label htmlFor="role" className="block text-sm font-medium text-muted-foreground mb-1.5">
                  Target Job Role / Viva Topic
                </label>
                <input
                  id="role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Backend Developer or MSc Project Viva"
                  required
                  disabled={loading}
                  className="block w-full h-11 rounded-xl border border-input bg-background/50 px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="level" className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Difficulty
                  </label>
                  <select
                    id="level"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    disabled={loading}
                    className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-sm text-foreground"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="focusType" className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Interview Focus
                  </label>
                  <select
                    id="focusType"
                    value={focusType}
                    onChange={(e) => setFocusType(e.target.value)}
                    disabled={loading}
                    className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-sm text-foreground"
                  >
                    <option value="Mixed">Mixed</option>
                    <option value="Technical">Technical</option>
                    <option value="Project Based">Project Viva</option>
                    <option value="HR">HR</option>
                    <option value="Behavioral">Behavioral</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="qCount" className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Questions ({questionCount})
                  </label>
                  <input
                    id="qCount"
                    type="number"
                    min={3}
                    max={10}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Math.min(10, Math.max(3, Number(e.target.value) || 5)))}
                    className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="timeLimit" className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Time Limit (min)
                  </label>
                  <input
                    id="timeLimit"
                    type="number"
                    min={5}
                    max={60}
                    value={timeLimitMinutes}
                    onChange={(e) => setTimeLimitMinutes(Math.min(60, Math.max(5, Number(e.target.value) || 15)))}
                    className="block w-full h-10 rounded-xl border border-input bg-background/50 px-3 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || resumes.length === 0 || !role.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/95 transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating Prep Set...</span>
                  </>
                ) : (
                  <>
                    <GraduationCap className="h-4 w-4" />
                    <span>Start Prep Session</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {interview ? (
            <div className="space-y-6">
              {interview.isMock && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-600 dark:text-amber-400">
                  <Info className="h-5 w-5 shrink-0 mt-0.5" />
                  <p>
                    Development demo mode active. Configure server AI credentials to generate live interview sets.
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
                <div>
                  <h2 className="text-xl font-bold leading-tight">
                    {interview.role} ({interview.focusType || "Mixed"})
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Difficulty: {interview.level} &bull; Estimate-only AI feedback (not a hiring decision).
                  </p>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-card border border-border text-xs font-mono">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  <span>{formatTimer(secondsRemaining)}</span>
                  <button
                    type="button"
                    aria-label={timerRunning ? "Pause timer" : "Start timer"}
                    onClick={() => setTimerRunning((v) => !v)}
                    className="p-1 hover:text-primary cursor-pointer"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Reset timer"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsRemaining((interview.timeLimitMinutes || timeLimitMinutes) * 60);
                    }}
                    className="p-1 hover:text-primary cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {interview.questions.map((q, i) => {
                  const isAnswerVisible = !!visibleAnswers[i];
                  const savedFeedback = feedbackMap[i];
                  return (
                    <div
                      key={i}
                      className="p-5 rounded-2xl bg-card border border-border space-y-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold uppercase tracking-wider">
                            {q.type || "Technical"} &bull; Q{i + 1}
                          </span>
                          <h3 className="text-sm sm:text-base font-bold leading-snug">{q.question}</h3>
                        </div>
                        <button
                          type="button"
                          aria-label="Toggle sample guidance"
                          onClick={() => toggleAnswer(i)}
                          className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary shrink-0 cursor-pointer"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${isAnswerVisible ? "rotate-180" : ""}`}
                          />
                        </button>
                      </div>

                      {isAnswerVisible && (
                        <div className="p-4 rounded-xl bg-secondary/40 border border-border">
                          <p className="text-xs font-bold uppercase tracking-wider mb-1.5 flex items-center gap-1.5 text-primary">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Sample Guidance</span>
                          </p>
                          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                            {q.sampleAnswer}
                          </p>
                        </div>
                      )}

                      <div className="space-y-2 pt-2 border-t border-border/60">
                        <label htmlFor={`answer-${i}`} className="text-xs font-medium text-muted-foreground block">
                          Your Practice Answer
                        </label>
                        <textarea
                          id={`answer-${i}`}
                          rows={3}
                          value={draftAnswers[i] || ""}
                          onChange={(e) =>
                            setDraftAnswers((prev) => ({ ...prev, [i]: e.target.value }))
                          }
                          placeholder="Draft your response using clear structure (Context, Action, Trade-offs, Verification)..."
                          className="w-full p-3 rounded-xl border border-input bg-background text-xs sm:text-sm resize-y"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleSubmitPracticeAnswer(i, q.question)}
                            disabled={evaluatingIdx === i}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {evaluatingIdx === i ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            <span>{evaluatingIdx === i ? "Evaluating..." : "Evaluate & Save Answer"}</span>
                          </button>
                        </div>
                      </div>

                      {savedFeedback && (
                        <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-2 text-xs">
                          <div className="flex items-center justify-between font-bold text-emerald-500">
                            <span className="flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4" />
                              Saved Rubric Feedback
                            </span>
                            <span className="font-mono">{savedFeedback.score ?? 0}/100</span>
                          </div>
                          {savedFeedback.feedback?.strengths && savedFeedback.feedback.strengths.length > 0 && (
                            <p className="text-muted-foreground">
                              <strong>Strengths:</strong> {savedFeedback.feedback.strengths.join("; ")}
                            </p>
                          )}
                          {savedFeedback.feedback?.improvements && savedFeedback.feedback.improvements.length > 0 && (
                            <p className="text-muted-foreground">
                              <strong>Improvements:</strong> {savedFeedback.feedback.improvements.join("; ")}
                            </p>
                          )}
                          {savedFeedback.followUpQuestion && (
                            <p className="text-muted-foreground">
                              <strong>Follow-up Question:</strong> {savedFeedback.followUpQuestion}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-12 border border-dashed border-border rounded-2xl bg-card/50 text-center flex flex-col items-center justify-center min-h-[300px]">
              <GraduationCap className="h-10 w-10 text-muted-foreground mb-4 opacity-50" />
              <p className="font-semibold">No interview session active</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-[280px]">
                Configure difficulty, focus, question count, and timer on the left to start practicing.
              </p>
            </div>
          )}

          <div className="p-6 rounded-2xl bg-card border border-border shadow-md">
            <h2 className="text-base font-bold mb-4">Saved Interview History</h2>
            {previousSessions.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No saved interview coaching sessions yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[240px] overflow-y-auto pr-1">
                {previousSessions.map((session) => (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => handleSelectPrevious(session)}
                    className="p-3.5 rounded-xl border border-border bg-secondary/45 dark:bg-secondary/20 hover:border-primary/40 transition-all cursor-pointer flex justify-between items-start gap-2 text-left group"
                  >
                    <div className="overflow-hidden flex-1">
                      <p className="text-xs font-bold group-hover:text-primary transition-colors truncate">
                        {session.role} ({session.level})
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {session.questions.length} Questions &bull; {session.answers?.length || 0} Saved Answers
                      </p>
                    </div>
                    <Eye className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0 mt-0.5" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
