import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FileText, GitBranch, FlaskConical, Settings } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Guides for getting started with Resume Analysis, GitHub Scanner, ML Service, and OAuth setup.",
};

export default function HelpPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Help Center</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Quick guidance for configuring and operating each SkillBridge AI 2.0 workflow.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          {[
            {
              icon: FileText,
              title: "Resume Upload & ATS Rubric",
              text: "Upload PDF, DOCX, or PNG/JPG/WEBP files up to 10MB, or paste plain resume text. If a PDF is image-scanned, AI OCR fallback enables automatic extraction.",
              href: "/dashboard/resume-upload",
            },
            {
              icon: GitBranch,
              title: "GitHub Repository Analyzer",
              text: "Paste any public https://github.com/owner/repo URL. Set GITHUB_TOKEN in .env to increase GitHub REST API hourly rate limits.",
              href: "/dashboard/github-analyzer",
            },
            {
              icon: FlaskConical,
              title: "Python ML Service Setup",
              text: "Start the FastAPI service inside ml-service/ on port 8001 (ML_SERVICE_URL) to enable live job risk predictions and TF-IDF similarity.",
              href: "/dashboard/ml-insights",
            },
            {
              icon: Settings,
              title: "Environment & Health Checks",
              text: "Visit Dashboard -> Settings or /status to verify database connectivity, AI engine health, OAuth, and ML service reachability.",
              href: "/status",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="p-6 rounded-2xl bg-card border border-border space-y-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary w-fit">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold">{item.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.text}</p>
                <Link
                  href={item.href.startsWith("/dashboard") ? `/login?redirect=${encodeURIComponent(item.href)}` : item.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{item.href.startsWith("/dashboard") ? "Sign In to Open" : "Open Page"}</span>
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
