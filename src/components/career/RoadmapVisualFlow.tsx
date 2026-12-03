"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Radar,
  Rocket,
  Sparkles,
  Target,
} from "lucide-react";

interface StageSpec {
  step: string;
  title: string;
  subtitle: string;
  badge: string;
  hourShare: number;
  accent: "emerald" | "cyan" | "violet" | "amber";
  deliverable: string;
  nodes: string[];
}

const ROLE_STAGE_PRESETS: Array<{
  match: RegExp;
  stages: [string[], string[], string[], string[]];
}> = [
  {
    match: /ai|ml|machine|data scientist/i,
    stages: [
      ["Python & NumPy", "Linear Algebra", "Git & Reproducibility"],
      ["Scikit-Learn", "PyTorch Fundamentals", "Feature Engineering"],
      ["RAG / LLM Pipelines", "Eval & Benchmarks", "FastAPI Inference"],
      ["ML System Design", "Model Drift Viva", "Production Deployment"],
    ],
  },
  {
    match: /front|react|ui/i,
    stages: [
      ["Semantic HTML/CSS", "TypeScript Types", "Git Workflows"],
      ["React Hooks & State", "Next.js App Router", "Accessibility (a11y)"],
      ["Design Systems", "State Caching & Perf", "Automated UI Tests"],
      ["Core Web Vitals", "Live UI Architecture", "Portfolio Case Study"],
    ],
  },
  {
    match: /back|api|platform/i,
    stages: [
      ["Git & Linux CLI", "SQL & Indexing", "HTTP & REST"],
      ["Node.js / Express", "Auth & Security", "Schema Migrations"],
      ["Caching & Queues", "Observability Logs", "Integration Testing"],
      ["System Scaling", "Incident Walkthrough", "Cloud CI/CD"],
    ],
  },
  {
    match: /devops|cloud|sre/i,
    stages: [
      ["Linux Networking", "Git & Bash", "Containers Intro"],
      ["Docker Compose", "CI/CD Pipelines", "Terraform IaC"],
      ["Kubernetes Basics", "Prometheus & Logs", "Secrets Hardening"],
      ["Zero-Downtime Rollout", "SLO Debugging", "Multi-Env Deploy"],
    ],
  },
  {
    match: /cyber|security/i,
    stages: [
      ["TCP/IP & DNS", "Linux Permissions", "Auth Fundamentals"],
      ["OWASP Top 10", "Threat Modeling", "Packet Inspection"],
      ["SIEM & Log Triage", "API Hardening Lab", "Incident Playbooks"],
      ["Red/Blue Walkthrough", "Compliance Brief", "Portfolio Writeup"],
    ],
  },
];

const DEFAULT_STAGES: [string[], string[], string[], string[]] = [
  ["Git Workflows", "SQL Modeling", "Core Language Basics"],
  ["TypeScript & React", "REST APIs & Auth", "Relational Schemas"],
  ["Full-Stack Capstone", "Automated Testing", "CI/CD & Cloud Deploy"],
  ["System Design Viva", "DSA Pattern Drills", "Live Project Defense"],
];

function getRoleStageNodes(targetRole: string): [string[], string[], string[], string[]] {
  const found = ROLE_STAGE_PRESETS.find((preset) => preset.match.test(targetRole));
  return found ? found.stages : DEFAULT_STAGES;
}

const ACCENT_CLASSES: Record<
  StageSpec["accent"],
  {
    pill: string;
    ring: string;
    glow: string;
    iconBg: string;
    dot: string;
  }
> = {
  emerald: {
    pill: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    ring: "border-emerald-500/50 shadow-emerald-500/10",
    glow: "from-emerald-500/15 via-emerald-500/5 to-transparent",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  cyan: {
    pill: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30",
    ring: "border-cyan-500/50 shadow-cyan-500/10",
    glow: "from-cyan-500/15 via-cyan-500/5 to-transparent",
    iconBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    dot: "bg-cyan-500",
  },
  violet: {
    pill: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30",
    ring: "border-violet-500/50 shadow-violet-500/10",
    glow: "from-violet-500/15 via-violet-500/5 to-transparent",
    iconBg: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
    dot: "bg-violet-500",
  },
  amber: {
    pill: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30",
    ring: "border-amber-500/50 shadow-amber-500/10",
    glow: "from-amber-500/15 via-amber-500/5 to-transparent",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
  },
};

export function CareerPipelineDiagram({
  targetRole,
  goalType,
  weeklyHoursBudget,
}: {
  targetRole: string;
  goalType: string;
  weeklyHoursBudget: number;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  const stages: StageSpec[] = useMemo(() => {
    const [n1, n2, n3, n4] = getRoleStageNodes(targetRole || "Full Stack Developer");
    return [
      {
        step: "01",
        title: "Gap Audit & Foundations",
        subtitle: "DAG prerequisite alignment",
        badge: "Diagnostic",
        hourShare: 0.2,
        accent: "emerald",
        deliverable: "Verified baseline & gap map",
        nodes: n1,
      },
      {
        step: "02",
        title: "Core Stack Mastery",
        subtitle: "Hands-on framework drills",
        badge: "Core Skills",
        hourShare: 0.35,
        accent: "cyan",
        deliverable: "Typed API & UI modules",
        nodes: n2,
      },
      {
        step: "03",
        title: "Proof Projects & Testing",
        subtitle: "Deployable evidence build",
        badge: "Portfolio",
        hourShare: 0.3,
        accent: "violet",
        deliverable: "Tested production repo",
        nodes: n3,
      },
      {
        step: "04",
        title: "Viva & Role Readiness",
        subtitle: "Architecture & defense prep",
        badge: "Launch",
        hourShare: 0.15,
        accent: "amber",
        deliverable: "Mock viva & system brief",
        nodes: n4,
      },
    ];
  }, [targetRole]);

  const activeStage = stages[activeIndex] || stages[0];
  const approxTotalHours = Math.max(24, Math.min(180, Math.round(weeklyHoursBudget * 8)));
  const activeStageHours = Math.max(4, Math.round(approxTotalHours * activeStage.hourShare));

  const icons = [Radar, Layers, Cpu, Rocket];

  return (
    <section
      aria-label="Career Roadmap Visual Architecture Flow"
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 md:p-6 shadow-sm"
    >
      {/* Subtle architectural dot-grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, var(--grid-line-major) 1px, transparent 0)",
          backgroundSize: "22px 22px",
        }}
      />

      <div className="relative z-10 space-y-5">
        {/* Top Diagram Header & Hybrid Pipeline Blueprint */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" />
              <span>Interactive Blueprint Flow</span>
            </div>
            <h2 className="text-base md:text-lg font-bold tracking-tight">
              Execution Pipeline for{" "}
              <span className="text-primary">{targetRole || "Custom Career Role"}</span>
            </h2>
          </div>

          {/* Data-source to Roadmap flow mini-diagram */}
          <div className="hidden lg:flex items-center gap-2 rounded-xl border border-border bg-background/80 backdrop-blur-sm px-3 py-2 text-[11px] text-muted-foreground shadow-xs">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Database className="h-3.5 w-3.5 text-emerald-500" />
              Profile + Assessments
            </span>
            <svg width="26" height="10" viewBox="0 0 26 10" className="text-primary shrink-0">
              <line
                x1="0"
                y1="5"
                x2="21"
                y2="5"
                stroke="currentColor"
                strokeWidth="1.75"
                className="animate-flow-dash"
              />
              <polygon points="21,2 26,5 21,8" fill="currentColor" />
            </svg>
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <GitBranch className="h-3.5 w-3.5 text-cyan-500" />
              DAG Topological Sort
            </span>
            <svg width="26" height="10" viewBox="0 0 26 10" className="text-primary shrink-0">
              <line
                x1="0"
                y1="5"
                x2="21"
                y2="5"
                stroke="currentColor"
                strokeWidth="1.75"
                className="animate-flow-dash"
              />
              <polygon points="21,2 26,5 21,8" fill="currentColor" />
            </svg>
            <span className="inline-flex items-center gap-1 font-semibold text-primary">
              <Target className="h-3.5 w-3.5" />
              {goalType.replace(/_/g, " ")}
            </span>
          </div>
        </div>

        {/* Custom Architectural Vector Flow Graphic */}
        <div className="rounded-xl border border-border/80 bg-background/75 p-4 overflow-x-auto transition-all duration-300 hover:border-primary/40 hover:shadow-md">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Visual System Diagram — How Your Roadmap Adapts
            </span>
            <span className="text-[11px] text-primary font-medium">
              Live Sync: Profile → DAG Engine → Milestones
            </span>
          </div>
          <svg
            viewBox="0 0 960 124"
            className="w-full min-w-[680px] h-auto select-none"
            role="img"
            aria-label="Career Roadmap synthesis architecture flow diagram from input sources to verified deliverables"
          >
            <defs>
              <linearGradient id="sbFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="50%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>

            {/* Animated Connecting Flow Paths */}
            <path
              d="M 218 62 L 254 62"
              stroke="url(#sbFlowGrad)"
              strokeWidth="2.5"
              fill="none"
              className="animate-flow-dash"
            />
            <polygon points="251,57 260,62 251,67" fill="#10b981" />

            <path
              d="M 464 62 L 500 62"
              stroke="url(#sbFlowGrad)"
              strokeWidth="2.5"
              fill="none"
              className="animate-flow-dash"
            />
            <polygon points="497,57 506,62 497,67" fill="#06b6d4" />

            <path
              d="M 710 62 L 746 62"
              stroke="url(#sbFlowGrad)"
              strokeWidth="2.5"
              fill="none"
              className="animate-flow-dash"
            />
            <polygon points="743,57 752,62 743,67" fill="#8b5cf6" />

            {/* Node 1 */}
            <g className="transition-transform duration-300 hover:opacity-95">
              <rect
                x="12"
                y="16"
                width="206"
                height="92"
                rx="14"
                className="fill-card stroke-emerald-500/45"
                strokeWidth="1.5"
              />
              <circle cx="34" cy="40" r="8" className="fill-emerald-500/20 stroke-emerald-500" strokeWidth="1.5" />
              <text x="50" y="44" className="fill-foreground text-[12px] font-bold">
                1. Evidence Inputs
              </text>
              <text x="26" y="68" className="fill-muted-foreground text-[11px]">
                Resume • GitHub Scans
              </text>
              <text x="26" y="88" className="fill-muted-foreground text-[11px]">
                Verified Skill Assessments
              </text>
            </g>

            {/* Node 2 */}
            <g className="transition-transform duration-300 hover:opacity-95">
              <rect
                x="260"
                y="16"
                width="204"
                height="92"
                rx="14"
                className="fill-card stroke-cyan-500/45"
                strokeWidth="1.5"
              />
              <circle cx="282" cy="40" r="8" className="fill-cyan-500/20 stroke-cyan-500" strokeWidth="1.5" />
              <text x="298" y="44" className="fill-foreground text-[12px] font-bold">
                2. Prerequisite DAG
              </text>
              <text x="274" y="68" className="fill-muted-foreground text-[11px]">
                Topological Dependency Sort
              </text>
              <text x="274" y="88" className="fill-muted-foreground text-[11px]">
                Gap Severity Prioritization
              </text>
            </g>

            {/* Node 3 */}
            <g className="transition-transform duration-300 hover:opacity-95">
              <rect
                x="506"
                y="16"
                width="204"
                height="92"
                rx="14"
                className="fill-card stroke-violet-500/45"
                strokeWidth="1.5"
              />
              <circle cx="528" cy="40" r="8" className="fill-violet-500/20 stroke-violet-500" strokeWidth="1.5" />
              <text x="544" y="44" className="fill-foreground text-[12px] font-bold">
                3. AI Sprint Planner
              </text>
              <text x="520" y="68" className="fill-muted-foreground text-[11px]">
                {weeklyHoursBudget} hrs/wk Pace Calibration
              </text>
              <text x="520" y="88" className="fill-muted-foreground text-[11px]">
                Projects &amp; Viva Drills
              </text>
            </g>

            {/* Node 4 */}
            <g className="transition-transform duration-300 hover:opacity-95">
              <rect
                x="752"
                y="16"
                width="196"
                height="92"
                rx="14"
                className="fill-card stroke-amber-500/45"
                strokeWidth="1.5"
              />
              <circle cx="774" cy="40" r="8" className="fill-amber-500/20 stroke-amber-500" strokeWidth="1.5" />
              <text x="790" y="44" className="fill-foreground text-[12px] font-bold">
                4. Ship &amp; Track
              </text>
              <text x="766" y="68" className="fill-muted-foreground text-[11px]">
                Milestones &amp; Task Notes
              </text>
              <text x="766" y="88" className="fill-muted-foreground text-[11px]">
                PDF &amp; CSV Export
              </text>
            </g>
          </svg>
        </div>

        {/* 4-Node Animated Flowchart Cards + Connectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 relative">
          {stages.map((stage, idx) => {
            const Icon = icons[idx] || Radar;
            const styles = ACCENT_CLASSES[stage.accent];
            const isSelected = idx === activeIndex;
            const stageHours = Math.max(4, Math.round(approxTotalHours * stage.hourShare));

            return (
              <div key={stage.step} className="relative flex items-stretch">
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className={`group relative w-full text-left rounded-xl border p-4 transition-all duration-300 cursor-pointer flex flex-col justify-between gap-3 bg-background/90 backdrop-blur-sm hover:-translate-y-1 hover:shadow-lg ${
                    isSelected
                      ? `${styles.ring} shadow-md`
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-br ${styles.glow} transition-opacity duration-300 ${
                      isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-80"
                    }`}
                  />

                  <div className="relative z-10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg p-2 transition-transform duration-300 group-hover:scale-110 ${styles.iconBg}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${styles.pill}`}
                      >
                        Stage {stage.step} • {stage.badge}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold leading-snug group-hover:text-primary transition-colors">
                        {stage.title}
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{stage.subtitle}</p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {stage.nodes.map((node) => (
                        <span
                          key={node}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-foreground/90 transition-colors group-hover:border-primary/30"
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
                          {node}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between pt-2 border-t border-border/60 text-[10px] text-muted-foreground">
                    <span>Est. ~{stageHours}h</span>
                    <span className="font-semibold text-foreground/80 truncate max-w-[140px]">
                      {stage.deliverable}
                    </span>
                  </div>
                </button>

                {/* Animated connector arrow between stages on lg */}
                {idx < stages.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="hidden lg:flex items-center justify-center w-3.5 -mr-3.5 z-20 pointer-events-none"
                  >
                    <svg width="20" height="16" viewBox="0 0 20 16" className="text-primary">
                      <line
                        x1="0"
                        y1="8"
                        x2="14"
                        y2="8"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="animate-flow-dash"
                      />
                      <polygon points="13,4 20,8 13,12" fill="currentColor" />
                    </svg>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Interactive Stage Inspector Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-background/80 px-4 py-3 text-xs transition-all">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary font-mono text-xs font-bold">
              {activeStage.step}
            </span>
            <div>
              <p className="font-semibold text-foreground">
                {activeStage.title}{" "}
                <span className="font-normal text-muted-foreground">
                  — {activeStage.deliverable}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                Focus modules: {activeStage.nodes.join(" → ")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="rounded-lg border border-border bg-card px-2.5 py-1 font-medium">
              Stage Budget: ~{activeStageHours} hrs
            </span>
            <span className="rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 font-semibold text-primary">
              Pace: {weeklyHoursBudget} hrs/wk
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function RoadmapPhaseFlowDiagram({
  phases,
  onSelectPhase,
}: {
  phases: Array<{
    id: string;
    phaseOrder: number;
    title: string;
    status: string;
    tasks: Array<{ status: string; estimatedHours: number }>;
  }>;
  onSelectPhase?: (phaseId: string) => void;
}) {
  if (!phases || phases.length === 0) return null;

  return (
    <section
      aria-label="Milestone Prerequisite Flow Diagram"
      className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold tracking-tight">Milestone Progression Flow</h2>
        </div>
        <span className="text-[11px] text-muted-foreground">
          Click any phase node below to jump straight to its tasks
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {phases.map((phase, idx) => {
          const total = phase.tasks.length;
          const completed = phase.tasks.filter((t) => t.status === "COMPLETED").length;
          const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
          const totalHrs = phase.tasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
          const isComplete = total > 0 && completed === total;

          return (
            <div key={phase.id} className="relative flex items-stretch">
              <button
                type="button"
                onClick={() => onSelectPhase?.(phase.id)}
                className={`group w-full text-left rounded-xl border p-3.5 transition-all duration-300 cursor-pointer hover:-translate-y-1 hover:shadow-md ${
                  isComplete
                    ? "border-emerald-500/45 bg-emerald-500/5"
                    : "border-border bg-background/80 hover:border-primary/45"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary">
                    Phase {phase.phaseOrder}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                    {isComplete && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                    {pct}%
                  </span>
                </div>
                <p className="text-xs font-semibold line-clamp-2 group-hover:text-primary transition-colors min-h-[2rem]">
                  {phase.title}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>
                      {completed}/{total} tasks
                    </span>
                    <span>{totalHrs}h est.</span>
                  </div>
                </div>
              </button>

              {idx < phases.length - 1 && (
                <div
                  aria-hidden="true"
                  className="hidden lg:flex items-center justify-center w-3.5 -mr-3.5 z-10 pointer-events-none"
                >
                  <svg width="20" height="16" viewBox="0 0 20 16" className="text-primary/80">
                    <line
                      x1="0"
                      y1="8"
                      x2="14"
                      y2="8"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="animate-flow-dash"
                    />
                    <polygon points="13,4 20,8 13,12" fill="currentColor" />
                  </svg>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
