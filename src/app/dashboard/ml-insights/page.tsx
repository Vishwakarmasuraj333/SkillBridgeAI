"use client";

import { useEffect, useState } from "react";
import {
  FlaskConical,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Download,
  Loader2,
  GitCompare,
  Activity,
} from "lucide-react";

interface ExperimentMetadata {
  model_name: string;
  version: string;
  selected_estimator: string;
  trained_at: string;
  random_seed: number;
  dataset: {
    name: string;
    path: string;
    is_synthetic_fixture: boolean;
    total_records: number;
    train_records: number;
    test_records: number;
    label_distribution: Record<string, number>;
    limitations: string;
  };
  preprocessing: string[];
  selected_metrics: {
    precision: number;
    recall: number;
    f1: number;
    roc_auc: number | null;
    pr_auc: number | null;
    confusion_matrix: number[][];
    confusion_matrix_labels: string[];
  };
  baseline_comparisons: Record<
    string,
    { precision: number; recall: number; f1: number; roc_auc: number | null; pr_auc: number | null }
  >;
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
  const [experiment, setExperiment] = useState<ExperimentMetadata | null>(null);
  const [expSource, setExpSource] = useState("");

  // Job Risk Classifier Form
  const [jobTitle, setJobTitle] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [riskLoading, setRiskLoading] = useState(false);
  const [riskResult, setRiskResult] = useState<{
    riskPercentage: number;
    riskLevel: string;
    matchedIndicators: string[];
    selectedEstimator: string;
    isSyntheticFixtureModel: boolean;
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
      .catch(() => setMlHealth({ online: false, url: "http://127.0.0.1:8001", error: "Check failed" }));

    fetch("/api/ml/experiments")
      .then((r) => r.json())
      .then((d) => {
        if (d.experiment) {
          setExperiment(d.experiment);
          setExpSource(d.source || "");
        }
      })
      .catch(() => null);
  }, []);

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

  const exportExperimentReport = () => {
    if (!experiment) return;
    const blob = new Blob([JSON.stringify(experiment, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `skillbridge-ml-experiment-${experiment.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 text-foreground">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <FlaskConical className="h-7 w-7 text-primary" />
            <span>MSc IT ML Research &amp; Inference Hub</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Reproducible scikit-learn pipelines, dataset provenance, confusion matrix evaluation, and live FastAPI inference.
          </p>
        </div>

        {experiment && (
          <button
            type="button"
            onClick={exportExperimentReport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export Experiment JSON</span>
          </button>
        )}
      </div>

      {/* ML Service Connection Status */}
      <div className="p-4 rounded-2xl bg-card border border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Activity className="h-5 w-5 text-primary" />
          <div>
            <p className="text-sm font-semibold">
              {mlHealth?.fastApiOnline
                ? `Python FastAPI ML Service (${mlHealth.url})`
                : "ML Inference Engine (Built-in TypeScript TF-IDF + FastAPI Bridge)"}
            </p>
            <p className="text-xs text-muted-foreground">
              {mlHealth?.fastApiOnline
                ? "Online and serving live scikit-learn inference."
                : mlHealth?.online
                  ? mlHealth.note || "Built-in TypeScript TF-IDF & Job Risk engine active."
                  : mlHealth?.error || "Checking ML inference runtime..."}
            </p>
          </div>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold ${
            mlHealth?.online
              ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
              : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
          }`}
        >
          {mlHealth?.fastApiOnline
            ? "FASTAPI ONLINE"
            : mlHealth?.online
              ? "LIVE (TS ENGINE)"
              : "CHECKING"}
        </span>
      </div>

      {/* Interactive Inference Consoles */}
      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={runJobRisk} className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Job Posting Risk Classifier</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Screens job descriptions for suspicious/fraudulent posting patterns using TF-IDF + Logistic Regression.
          </p>
          <input
            type="text"
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job title (e.g., Remote Backend Engineer)"
            className="w-full h-10 px-3.5 rounded-xl border border-input bg-background text-sm"
          />
          <textarea
            required
            rows={4}
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
            placeholder="Paste job posting text to classify..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={riskLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {riskLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Classify Job Posting</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setJobTitle("URGENT WORK FROM HOME EARN $5000 WEEKLY");
                setJobDesc(
                  "No interview required! Immediate start. Pay $49 registration fee via gift card on Telegram to activate daily payout."
                );
              }}
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer"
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
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer"
            >
              Test Legitimate Sample
            </button>
          </div>

          {riskError && <p className="text-xs text-destructive">{riskError}</p>}
          {riskResult && (
            <div className="p-4 rounded-xl bg-secondary/40 border border-border space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span>Risk Level: {riskResult.riskLevel}</span>
                <span>{riskResult.riskPercentage}% score</span>
              </div>
              {riskResult.matchedIndicators.length > 0 && (
                <p>Matched phrases: {riskResult.matchedIndicators.join(", ")}</p>
              )}
              <p className="text-muted-foreground">{riskResult.disclaimer}</p>
            </div>
          )}
        </form>

        <form onSubmit={runSkillMatch} className="p-6 rounded-2xl bg-card border border-border space-y-4">
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">TF-IDF Skill &amp; Cosine Similarity</h2>
          </div>
          <p className="text-xs text-muted-foreground">
            Computes deterministic bigram TF-IDF cosine similarity and technical skill overlap (not hiring probability).
          </p>
          <textarea
            required
            rows={3}
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste resume excerpt..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm"
          />
          <textarea
            required
            rows={3}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste job description excerpt..."
            className="w-full p-3.5 rounded-xl border border-input bg-background text-sm"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={matchLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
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
              className="px-3 py-2 rounded-xl border border-border bg-secondary hover:bg-muted text-xs font-medium cursor-pointer"
            >
              Load Sample Pair
            </button>
          </div>

          {matchError && <p className="text-xs text-destructive">{matchError}</p>}
          {matchResult && (
            <div className="p-4 rounded-xl bg-secondary/40 border border-border space-y-2 text-xs">
              <p className="font-bold">
                Cosine Similarity: {matchResult.similarityPercentage}% • Skill Overlap: {matchResult.skillOverlapPercentage}%
              </p>
              <p>Matching skills: {matchResult.matchingSkills.join(", ") || "None"}</p>
              <p>Missing skills: {matchResult.missingSkills.join(", ") || "None"}</p>
              {matchResult.topSharedTerms && matchResult.topSharedTerms.length > 0 && (
                <p>Top shared terms: {matchResult.topSharedTerms.join(", ")}</p>
              )}
              <p className="text-muted-foreground">{matchResult.methodology}</p>
            </div>
          )}
        </form>
      </div>

      {/* Academic Evaluation Artifact Report */}
      {experiment && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-card border border-border space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">Experiment Evaluation Report ({expSource})</h2>
              <span className="text-xs font-mono text-muted-foreground">
                Seed: {experiment.random_seed} • Version: {experiment.version}
              </span>
            </div>

            {experiment.dataset.is_synthetic_fixture && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-500 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <strong>Synthetic Software-Testing Fixture Notice:</strong> {experiment.dataset.limitations}
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-secondary/40 border border-border">
                <p className="text-muted-foreground">Dataset</p>
                <p className="font-bold mt-1">{experiment.dataset.name}</p>
              </div>
              <div className="p-4 rounded-xl bg-secondary/40 border border-border">
                <p className="text-muted-foreground">Records (Train / Test)</p>
                <p className="font-bold mt-1">
                  {experiment.dataset.total_records} ({experiment.dataset.train_records} / {experiment.dataset.test_records})
                </p>
              </div>
              <div className="p-4 rounded-xl bg-secondary/40 border border-border">
                <p className="text-muted-foreground">Precision / Recall</p>
                <p className="font-bold mt-1">
                  {experiment.selected_metrics.precision} / {experiment.selected_metrics.recall}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-secondary/40 border border-border">
                <p className="text-muted-foreground">F1 / ROC-AUC</p>
                <p className="font-bold mt-1">
                  {experiment.selected_metrics.f1} / {experiment.selected_metrics.roc_auc ?? "N/A"}
                </p>
              </div>
            </div>

            {/* Baseline Comparison Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2 pr-4">Model</th>
                    <th className="py-2 px-3">Precision</th>
                    <th className="py-2 px-3">Recall</th>
                    <th className="py-2 px-3">F1</th>
                    <th className="py-2 px-3">ROC-AUC</th>
                    <th className="py-2 pl-3">PR-AUC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {Object.entries(experiment.baseline_comparisons).map(([name, m]) => (
                    <tr key={name}>
                      <td className="py-2.5 pr-4 font-mono font-semibold">{name}</td>
                      <td className="py-2.5 px-3">{m.precision}</td>
                      <td className="py-2.5 px-3">{m.recall}</td>
                      <td className="py-2.5 px-3">{m.f1}</td>
                      <td className="py-2.5 px-3">{m.roc_auc ?? "N/A"}</td>
                      <td className="py-2.5 pl-3">{m.pr_auc ?? "N/A"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-2">
              <div className="space-y-2">
                <h3 className="text-sm font-bold">Confusion Matrix (Held-Out Test Split)</h3>
                <table className="w-full text-center text-xs border border-border">
                  <thead>
                    <tr className="bg-secondary/50 border-b border-border">
                      <th className="p-2">Actual \ Predicted</th>
                      <th className="p-2">Legitimate (0)</th>
                      <th className="p-2">High Risk (1)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-border">
                      <td className="p-2 font-semibold">Legitimate (0)</td>
                      <td className="p-2 font-mono">{experiment.selected_metrics.confusion_matrix[0]?.[0] ?? 0}</td>
                      <td className="p-2 font-mono">{experiment.selected_metrics.confusion_matrix[0]?.[1] ?? 0}</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-semibold">High Risk (1)</td>
                      <td className="p-2 font-mono">{experiment.selected_metrics.confusion_matrix[1]?.[0] ?? 0}</td>
                      <td className="p-2 font-mono">{experiment.selected_metrics.confusion_matrix[1]?.[1] ?? 0}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold">Leakage-Free Preprocessing Steps</h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {experiment.preprocessing.map((step) => (
                    <li key={step} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
