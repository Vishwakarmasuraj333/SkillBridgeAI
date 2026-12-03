"use client";

import { useEffect, useState } from "react";
import {
  FlaskConical,
  CheckCircle2,
  ShieldAlert,
  Loader2,
  GitCompare,
  Activity,
  Sparkles,
  FileText,
  Layers,
  Cpu,
} from "lucide-react";

interface SavedResumeOption {
  id: string;
  title: string;
  text?: string;
}

export default function MlInsightsPage() {
  const [mlHealth, setMlHealth] = useState<{
    online: boolean;
    fastApiOnline?: boolean;
    mode?: string;
    url: string;
    note?: string;
    error?: string;
  } | null>(null);

  const [savedResumes, setSavedResumes] = useState<SavedResumeOption[]>([]);

  // Job Risk Classifier Form
  const [jobTitle, setJobTitle] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskResult, setRiskResult] = useState<{
    riskPercentage: number;
    riskLevel: string;
    matchedIndicators: string[];
    selectedEstimator: string;
    disclaimer: string;
  } | null>(null);
  const [riskError, setRiskError] = useState("");

  // TF-IDF Skill Match Form
  const [resumeText, setResumeText] = useState("");
  const [jdText, setJdText] = useState("");
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchResult, setMatchResult] = useState<{
    similarityPercentage: number;
    skillOverlapPercentage: number;
    matchingSkills: string[];
    missingSkills: string[];
    topSharedTerms: string[];
    methodology: string;
  } | null>(null);
  const [matchError, setMatchError] = useState("");

  useEffect(() => {
    fetch("/api/ml/health")
      .then((r) => r.json())
      .then((d) => setMlHealth(d))
      .catch(() =>
        setMlHealth({
          online: true,
          url: "",
          note: "Built-in TypeScript TF-IDF & Job Risk engine active.",
        })
      );

    fetch("/api/resumes")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.resumes)) {
          setSavedResumes(d.resumes);
        }
      })
      .catch(() => null);
  }, []);

  const handleLoadSavedResume = async (resumeId: string) => {
    if (!resumeId) return;
    try {
      const res = await fetch(`/api/resumes/${resumeId}`);
      const json = await res.json();
      if (res.ok && json?.resume?.text) {
        setResumeText(json.resume.text.slice(0, 8000));
      }
    } catch {
      // Ignore fetch errors cleanly
    }
  };

  const runJobRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    setRiskError("");
    setRiskResult(null);
    setRiskLoading(true);
    try {
      const res = await fetch("/api/ml/job-risk/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: jobTitle, description: jobDesc }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Prediction failed.");
      setRiskResult(data.prediction);
    } catch (err) {
      setRiskError(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setRiskLoading(false);
    }
  };

  const runSkillMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatchError("");
    setMatchResult(null);
    setMatchLoading(true);
    try {
      const res = await fetch("/api/ml/skills/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription: jdText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Skill matching failed.");
      setMatchResult(data.match);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : "Skill matching failed.");
    } finally {
      setMatchLoading(false);
    }
  };

  const riskBadgeStyle =
    riskResult?.riskLevel === "HIGH"
      ? "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30"
      : riskResult?.riskLevel === "MEDIUM"
      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30"
      : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30";

  const riskBarColor =
    riskResult?.riskLevel === "HIGH"
      ? "bg-rose-500"
      : riskResult?.riskLevel === "MEDIUM"
      ? "bg-amber-500"
      : "bg-emerald-500";

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-foreground">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 md:p-6 shadow-xs">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" />
              <span>Real-Time NLP &amp; Vector Inference Engine</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2.5">
              <FlaskConical className="h-7 w-7 text-primary shrink-0" />
              <span>ML Intelligence &amp; Inference Studio</span>
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground max-w-2xl">
              Live bigram TF-IDF cosine alignment, technical skill extraction, and explainable job-posting risk diagnostics for your real career data.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
              mlHealth?.online
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>
              {mlHealth?.fastApiOnline
                ? "FASTAPI + TF-IDF LIVE"
                : mlHealth?.online
                ? "INFERENCE ENGINE LIVE"
                : "INITIALIZING"}
            </span>
          </span>
        </div>

        {/* Visual ML Pipeline Flow Diagram */}
        <div className="relative z-10 mt-5 rounded-xl border border-border/80 bg-background/70 p-4 overflow-x-auto">
          <div className="flex items-center justify-between mb-2.5 text-[11px]">
            <span className="font-semibold uppercase tracking-wider text-muted-foreground">
              Live Inference Pipeline Architecture
            </span>
            <span className="font-medium text-primary">
              Zero-leakage deterministic preprocessing &amp; scoring
            </span>
          </div>
          <svg
            viewBox="0 0 920 96"
            className="w-full min-w-[640px] h-auto select-none"
            role="img"
            aria-label="SkillBridge ML text preprocessing and inference architecture diagram"
          >
            <path d="M 205 48 L 245 48" stroke="#10b981" strokeWidth="2" fill="none" className="animate-flow-dash" />
            <polygon points="242,43 250,48 242,53" fill="#10b981" />

            <path d="M 435 48 L 475 48" stroke="#06b6d4" strokeWidth="2" fill="none" className="animate-flow-dash" />
            <polygon points="472,43 480,48 472,53" fill="#06b6d4" />

            <path d="M 675 48 L 715 48" stroke="#8b5cf6" strokeWidth="2" fill="none" className="animate-flow-dash" />
            <polygon points="712,43 720,48 712,53" fill="#8b5cf6" />

            <rect x="8" y="12" width="197" height="72" rx="12" className="fill-card stroke-emerald-500/40" strokeWidth="1.5" />
            <text x="22" y="38" className="fill-foreground text-[12px] font-bold">1. Text Normalization</text>
            <text x="22" y="58" className="fill-muted-foreground text-[10px]">HTML strip • Token cleanup</text>
            <text x="22" y="73" className="fill-muted-foreground text-[10px]">Skill taxonomy canonicalization</text>

            <rect x="250" y="12" width="185" height="72" rx="12" className="fill-card stroke-cyan-500/40" strokeWidth="1.5" />
            <text x="264" y="38" className="fill-foreground text-[12px] font-bold">2. TF-IDF Vectorizer</text>
            <text x="264" y="58" className="fill-muted-foreground text-[10px]">Unigram + Bigram weighting</text>
            <text x="264" y="73" className="fill-muted-foreground text-[10px]">Sublinear term frequency</text>

            <rect x="480" y="12" width="195" height="72" rx="12" className="fill-card stroke-violet-500/40" strokeWidth="1.5" />
            <text x="494" y="38" className="fill-foreground text-[12px] font-bold">3. Model Inference</text>
            <text x="494" y="58" className="fill-muted-foreground text-[10px]">Cosine similarity scoring</text>
            <text x="494" y="73" className="fill-muted-foreground text-[10px]">Fraud pattern signal weights</text>

            <rect x="720" y="12" width="192" height="72" rx="12" className="fill-card stroke-amber-500/40" strokeWidth="1.5" />
            <text x="734" y="38" className="fill-foreground text-[12px] font-bold">4. Explainable Output</text>
            <text x="734" y="58" className="fill-muted-foreground text-[10px]">Matched &amp; missing terms</text>
            <text x="734" y="73" className="fill-muted-foreground text-[10px]">Transparent risk flags</text>
          </svg>
        </div>
      </div>

      {/* Interactive Inference Consoles */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Job Posting Risk Classifier */}
        <form
          onSubmit={runJobRisk}
          className="p-6 rounded-2xl bg-card border border-border space-y-4 transition-all duration-300 hover:border-primary/35 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">Job Posting Risk Screener</h2>
            </div>
            <span className="rounded-full border border-border bg-secondary/50 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              TF-IDF + Signal Weights
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Analyzes job titles and descriptions for suspicious payment requests, off-platform redirects, and unrealistic guarantee patterns.
          </p>
          <input
            type="text"
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job title (e.g., Remote Backend Engineer)"
            className="w-full h-10 px-3.5 rounded-xl border border-input bg-background text-sm transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <textarea
            required
            rows={4}
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
            placeholder="Paste job posting text to classify..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={riskLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50 hover:opacity-95 transition-all"
            >
              {riskLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Screen Job Posting</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setJobTitle("URGENT WORK FROM HOME EARN $5000 WEEKLY");
                setJobDesc(
                  "No interview required! Immediate start. Pay $49 registration fee via gift card on Telegram to activate daily payout."
                );
              }}
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer transition-colors"
            >
              Test Suspicious Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setJobTitle("Full Stack Software Engineer");
                setJobDesc(
                  "Build and maintain TypeScript Next.js applications and REST APIs with automated tests and MySQL schemas. 2+ years React, SQL, and Git experience."
                );
              }}
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer transition-colors"
            >
              Test Verified Sample
            </button>
          </div>

          {riskError && <p className="text-xs text-destructive">{riskError}</p>}
          {riskResult && (
            <div className="p-4 rounded-xl bg-secondary/40 border border-border space-y-3 text-xs animate-fade-up">
              <div className="flex items-center justify-between gap-2">
                <span className={`px-2.5 py-0.5 rounded-full border font-bold ${riskBadgeStyle}`}>
                  {riskResult.riskLevel} RISK
                </span>
                <span className="font-mono font-bold text-sm">{riskResult.riskPercentage}% risk score</span>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${riskBarColor}`}
                  style={{ width: `${Math.max(4, Math.min(100, riskResult.riskPercentage))}%` }}
                />
              </div>
              {riskResult.matchedIndicators.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {riskResult.matchedIndicators.map((ind) => (
                    <span
                      key={ind}
                      className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-muted-foreground leading-relaxed">{riskResult.disclaimer}</p>
            </div>
          )}
        </form>

        {/* TF-IDF Skill Match Form */}
        <form
          onSubmit={runSkillMatch}
          className="p-6 rounded-2xl bg-card border border-border space-y-4 transition-all duration-300 hover:border-primary/35 hover:shadow-md"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GitCompare className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">TF-IDF Skill &amp; Cosine Similarity</h2>
            </div>
            <span className="rounded-full border border-border bg-secondary/50 px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              Bigram Cosine
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Computes deterministic unigram + bigram TF-IDF cosine similarity and exact skill coverage between your resume and a target job description.
          </p>

          {savedResumes.length > 0 && (
            <div className="flex items-center gap-2">
              <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
              <select
                aria-label="Load saved resume"
                defaultValue=""
                onChange={(e) => handleLoadSavedResume(e.target.value)}
                className="flex-1 rounded-xl border border-input bg-background px-3 py-1.5 text-xs focus:outline-none focus:border-primary"
              >
                <option value="">Import text from one of your saved resumes...</option>
                {savedResumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <textarea
            required
            rows={3}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste resume excerpt or import a saved resume above..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <textarea
            required
            rows={3}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste job description text..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={matchLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50 hover:opacity-95 transition-all"
            >
              {matchLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Compute TF-IDF Similarity</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setResumeText(
                  "Full Stack Developer experienced with TypeScript, React, Next.js, Node.js, Prisma, MySQL, REST API, and Git."
                );
                setJdText(
                  "Hiring a Full Stack Engineer proficient in TypeScript, React, Next.js, PostgreSQL or MySQL, Docker, and CI/CD pipelines."
                );
              }}
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer transition-colors"
            >
              Load Sample Pair
            </button>
          </div>

          {matchError && <p className="text-xs text-destructive">{matchError}</p>}
          {matchResult && (
            <div className="p-4 rounded-xl bg-secondary/40 border border-border space-y-3 text-xs animate-fade-up">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-border bg-card p-2.5">
                  <p className="text-[10px] text-muted-foreground">Cosine Similarity</p>
                  <p className="text-base font-bold text-primary">{matchResult.similarityPercentage}%</p>
                </div>
                <div className="rounded-lg border border-border bg-card p-2.5">
                  <p className="text-[10px] text-muted-foreground">Skill Overlap</p>
                  <p className="text-base font-bold text-cyan-500">{matchResult.skillOverlapPercentage}%</p>
                </div>
              </div>

              {matchResult.matchingSkills.length > 0 && (
                <div>
                  <p className="font-semibold mb-1 text-emerald-600 dark:text-emerald-400">
                    Matching Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {matchResult.matchingSkills.map((s) => (
                      <span
                        key={s}
                        className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {matchResult.missingSkills.length > 0 && (
                <div>
                  <p className="font-semibold mb-1 text-amber-600 dark:text-amber-400">
                    Missing / Unverified Skills
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {matchResult.missingSkills.map((s) => (
                      <span
                        key={s}
                        className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {matchResult.topSharedTerms && matchResult.topSharedTerms.length > 0 && (
                <p className="text-muted-foreground">
                  Top shared TF-IDF terms: <span className="font-mono">{matchResult.topSharedTerms.join(", ")}</span>
                </p>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Production ML Engine Capabilities */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
          <div className="inline-flex p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Layers className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold">Deterministic Skill Taxonomy</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Canonicalizes synonyms and preserves language distinctions (such as C++ vs C# and TypeScript vs JavaScript) before computing overlap.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
          <div className="inline-flex p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
            <Cpu className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold">Bigram TF-IDF Vector Alignment</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Extracts normalized unigrams and bigrams with sublinear term-frequency scaling to measure genuine textual overlap cleanly without hallucinated scores.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-2 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5">
          <div className="inline-flex p-2 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold">Explainable Risk Indicators</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Flags concrete risk patterns (payment requests, off-platform messaging redirects, unrealistic pay guarantees) alongside exact matched phrases.
          </p>
        </div>
      </div>
    </div>
  );
}
