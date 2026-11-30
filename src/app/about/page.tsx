import type { Metadata } from "next";
import { ShieldCheck, GraduationCap, Cpu, GitBranch } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "About",
  description:
    "Mission, responsible AI philosophy, MSc IT academic context, and architecture behind SkillBridge AI 2.0.",
};

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-12">
        <div className="space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            ABOUT SKILLBRIDGE AI
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Transparent Career Intelligence Built With Engineering Rigor
          </h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            SkillBridge AI 2.0 was engineered as an MSc IT major-project-grade SaaS platform to demonstrate how modern LLM tooling, deterministic heuristics, secure web architecture, and reproducible scikit-learn pipelines work together responsibly.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {[
            {
              icon: ShieldCheck,
              title: "Responsible AI & Honest Metrics",
              body: "We separate deterministic formatting/security checks from semantic AI judgments, refuse to fabricate mock scores in production, and prevent models from inventing candidate credentials.",
            },
            {
              icon: GraduationCap,
              title: "MSc IT Research Context",
              body: "Includes an interactive ML Research Hub documenting dataset provenance, zero-leakage train/test splits, baseline comparisons, confusion matrices, and explicit limitations.",
            },
            {
              icon: GitBranch,
              title: "Developer Portfolio Intelligence",
              body: "Evaluates public GitHub repositories via bounded REST API inspection without executing untrusted repository code, redacting detected secrets immediately.",
            },
            {
              icon: Cpu,
              title: "Modern Full-Stack Architecture",
              body: "Built on Next.js App Router, React 19, TypeScript strict mode, Tailwind CSS v4, Prisma ORM (MySQL/TiDB), and a dedicated Python FastAPI ML microservice.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="p-6 rounded-2xl bg-card border border-border space-y-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary w-fit">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold">{card.title}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">{card.body}</p>
              </div>
            );
          })}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
