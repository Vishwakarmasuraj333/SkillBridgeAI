import type { Metadata } from "next";
import Link from "next/link";
import {
  FileText,
  Layers,
  GitCompare,
  FileCode,
  GraduationCap,
  GitBranch,
  Award,
  FlaskConical,
  History,
  ArrowRight,
} from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore SkillBridge AI 2.0 capabilities: ATS resume analysis, structured resume builder, job matching, GitHub repository analyzer, interview coaching, and ML research insights.",
};

const FEATURES = [
  {
    id: "resume-intelligence",
    icon: FileText,
    title: "AI Resume ATS Analysis",
    desc: "Parses PDF, DOCX, and image resumes, computes a transparent deterministic formatting rubric (sections, metrics, action verbs, links), and pairs it with structured AI feedback.",
    href: "/dashboard/resume-analyzer",
  },
  {
    id: "resume-builder",
    icon: Layers,
    title: "Structured Resume Builder & PDF Export",
    desc: "Edit personal info, summary, experience, projects, education, and skills with live preview, section reordering, version snapshots, template switching, and A4 PDF export.",
    href: "/dashboard/resume-builder",
  },
  {
    id: "job-matcher",
    icon: GitCompare,
    title: "Job Description Matcher",
    desc: "Compares selected resumes against pasted job descriptions with matching/missing skills, resume evidence, TF-IDF alignment, and honest improvement steps.",
    href: "/dashboard/job-matcher",
  },
  {
    id: "cover-letter",
    icon: FileCode,
    title: "Grounded Cover Letter Generator",
    desc: "Generates tailored cover letters with selectable tone and length while strictly grounding claims in your stored resume facts.",
    href: "/dashboard/cover-letter",
  },
  {
    id: "interview-coach",
    icon: GraduationCap,
    title: "Interactive Interview Coach",
    desc: "Builds HR, Technical, Project, and Behavioral practice sets, evaluates written or spoken answers with rubric scores, and generates follow-up questions.",
    href: "/dashboard/interview-coach",
  },
  {
    id: "github-analyzer",
    icon: GitBranch,
    title: "GitHub Repository Intelligence",
    desc: "Analyzes public GitHub repositories via official REST API: language breakdown, CI/test discovery, README quality review, file-linked skill evidence, and redacted secret checks.",
    href: "/dashboard/github-analyzer",
  },
  {
    id: "career-roadmap",
    icon: Award,
    title: "Skill Assessment & Career Roadmap",
    desc: "Cross-references target role skill benchmarks against your resumes and scanned repositories to build trackable weekly learning milestones.",
    href: "/dashboard/career-roadmap",
  },
  {
    id: "ml-insights",
    icon: FlaskConical,
    title: "ML Career Risk & Similarity Engine",
    desc: "Separate FastAPI + scikit-learn service exposing TF-IDF resume-job matching, suspicious job posting risk classification, and reproducible academic experiment metrics.",
    href: "/dashboard/ml-insights",
  },
  {
    id: "history-reports",
    icon: History,
    title: "Persistent History & Exportable Reports",
    desc: "Search, filter, inspect, export, and delete past resume analyses, GitHub scans, interview sessions, cover letters, and activity logs.",
    href: "/dashboard/history",
  },
];

export default function FeaturesPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-12">
        <div className="max-w-3xl space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            PLATFORM CAPABILITIES
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Built for End-to-End Career &amp; Code Intelligence
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Every feature in SkillBridge AI 2.0 connects directly to real database records, explicit scoring rubrics, and verifiable API outputs.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <section
                id={f.id}
                key={f.id}
                className="p-6 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-4 scroll-mt-24"
              >
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-lg font-bold">{f.title}</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </div>
                <Link
                  href={`/login?redirect=${encodeURIComponent(f.href)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Sign In to Open</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </section>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
