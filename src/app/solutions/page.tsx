import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Code2, Briefcase, RefreshCw, Compass, UserCheck, ArrowRight } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "How SkillBridge AI supports students, fresh graduates, software developers, internship applicants, career switchers, and active job seekers.",
};

const AUDIENCES = [
  {
    icon: GraduationCap,
    title: "Students & MSc/BSc Candidates",
    pain: "Academic projects rarely translate cleanly into recruiter-readable resume bullets.",
    solution: "Extract coursework and project achievements into structured ATS-friendly resumes and verify portfolio repositories before campus placements.",
    cta: "/dashboard/resume-builder",
  },
  {
    icon: Compass,
    title: "Fresh Graduates",
    pain: "Unsure which missing skills matter most for entry-level developer interviews.",
    solution: "Compare your resume against real job descriptions and generate a structured 8-week learning roadmap with milestone tracking.",
    cta: "/dashboard/career-roadmap",
  },
  {
    icon: Code2,
    title: "Software Developers",
    pain: "Public GitHub repositories often lack CI checks, tests, or clear setup docs during technical screening.",
    solution: "Run automated GitHub repository audits to detect missing tests, documentation gaps, and accidental committed secrets.",
    cta: "/dashboard/github-analyzer",
  },
  {
    icon: UserCheck,
    title: "Internship Applicants",
    pain: "Suspicious remote internship postings frequently ask for deposits or personal banking details.",
    solution: "Screen unfamiliar postings using our FastAPI scikit-learn job posting risk classifier alongside transparent indicator flags.",
    cta: "/dashboard/ml-insights",
  },
  {
    icon: RefreshCw,
    title: "Career Switchers",
    pain: "Hard to highlight transferable skills honestly without exaggerating prior experience.",
    solution: "Identify transferable skill matches, write grounded cover letters, and practice behavioral and project-based interview questions.",
    cta: "/dashboard/job-matcher",
  },
  {
    icon: Briefcase,
    title: "Active Job Seekers",
    pain: "Tracking tailored resume iterations, cover letters, and interview prep across applications.",
    solution: "Keep every resume version, analysis report, cover letter, and practice session organized in one searchable history workspace.",
    cta: "/dashboard/history",
  },
];

export default function SolutionsPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-7xl px-4 sm:px-6 py-16 space-y-12">
        <div className="max-w-3xl space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            SOLUTIONS BY ROLE
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Tailored Workflows for Every Career Stage
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Whether you are preparing your first technical portfolio or targeting senior engineering interviews, SkillBridge AI adapts to your artifacts.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {AUDIENCES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-6 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-lg font-bold">{item.title}</h2>
                  <p className="text-xs text-muted-foreground">
                    <strong className="text-foreground">Challenge:</strong> {item.pain}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.solution}</p>
                </div>
                <Link
                  href={`/login?redirect=${encodeURIComponent(item.cta)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Sign In to Start</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
