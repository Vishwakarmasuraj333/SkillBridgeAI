import Link from "next/link";
import {
  ArrowRight,
  FileText,
  GitBranch,
  GitCompare,
  GraduationCap,
  FlaskConical,
  ShieldCheck,
  Check,
  HelpCircle,
  Layers,
  Lock,
} from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { InteractivePreview } from "@/components/public/InteractivePreview";
import { AmbientHeroBackground } from "@/components/ui/AmbientHeroBackground";
import { ScrollReveal } from "@/components/ui/MotionPrimitives";

const FAQS = [
  {
    q: "Is the ATS score an official score from Workday or Greenhouse?",
    a: "No. Different employers configure different screening filters. SkillBridge AI provides an explainable estimate combining deterministic formatting checks (sections, word density, metrics, links) with semantic AI feedback.",
  },
  {
    q: "Does the GitHub Repository Analyzer execute code from scanned repositories?",
    a: "No. For security, SkillBridge AI never clones repositories, installs dependencies, or executes build scripts. It inspects bounded file metadata and text via the official GitHub REST API and immediately redacts any detected secret patterns.",
  },
  {
    q: "How does the Machine Learning module avoid data leakage?",
    a: "The Python FastAPI ML service splits datasets using stratified train/test partitioning before fitting TF-IDF vectorizers or classifiers, and records dataset provenance, random seeds, and per-class evaluation metrics.",
  },
  {
    q: "Can I use SkillBridge AI without configuring external AI keys?",
    a: "Core account management, deterministic ATS formatting checks, resume PDF export, GitHub structural/security scanning, and Python ML inference work locally. Live AI narrative features use server-configured AI credentials.",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground overflow-x-clip">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden pt-20 pb-16 md:pt-28 md:pb-24">
          <AmbientHeroBackground />

          <div className="container mx-auto max-w-6xl px-4 sm:px-6 text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/30 bg-primary/10 text-xs font-semibold text-primary mb-6 animate-fade-up">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse-subtle" aria-hidden="true" />
              <span>SkillBridge AI 2.0 &bull; Career &amp; Developer Intelligence</span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-foreground leading-[1.1] max-w-4xl mx-auto mb-6 animate-fade-up sb-delay-1">
              Build Your Career With{" "}
              <span className="text-primary">Intelligence.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed animate-fade-up sb-delay-2">
              Evaluate resumes with transparent ATS rubrics, inspect GitHub repositories for engineering maturity and exposed secrets, match job descriptions truthfully, practice tailored interviews, and explore reproducible ML diagnostics.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-14 animate-fade-up sb-delay-3">
              <Link
                href="/login?redirect=%2Fdashboard%2Fresume-upload"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold rounded-xl bg-primary text-primary-foreground sb-cta-primary shadow-lg"
              >
                <FileText className="h-4 w-4" />
                <span>Analyze My Resume</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/login?redirect=%2Fdashboard%2Fgithub-analyzer"
                className="group w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold rounded-xl bg-card text-foreground border border-border sb-cta-secondary"
              >
                <GitBranch className="h-4 w-4 text-primary transition-transform duration-150 group-hover:scale-110" />
                <span>Explore GitHub Analyzer</span>
              </Link>
            </div>

            <div className="animate-fade-up sb-delay-4">
              <InteractivePreview />
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="py-20 border-t border-border bg-card/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6">
            <ScrollReveal className="max-w-2xl mb-12">
              <h2 className="text-3xl font-bold tracking-tight mb-3">
                Five Integrated Intelligence Engines
              </h2>
              <p className="text-muted-foreground">
                Designed for students, fresh graduates, and software engineers who want measurable feedback backed by real artifacts.
              </p>
            </ScrollReveal>

            <ScrollReveal>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  {
                    icon: FileText,
                    title: "Resume Intelligence & Builder",
                    desc: "Upload PDF, DOCX, or image resumes, review a deterministic ATS rubric alongside AI suggestions, and export A4 PDFs across multiple templates.",
                    href: "/features#resume-intelligence",
                  },
                  {
                    icon: GitBranch,
                    title: "GitHub Repository Analyzer",
                    desc: "Inspect public repositories for README completeness, CI workflows, test discovery, dependency inventories, and redacted secret scanning.",
                    href: "/features#github-analyzer",
                  },
                  {
                    icon: GitCompare,
                    title: "Evidence-Based Job Matcher",
                    desc: "Compare resume skills against pasted job descriptions with missing skill identification, transferable strengths, and honest gap analysis.",
                    href: "/features#job-matcher",
                  },
                  {
                    icon: GraduationCap,
                    title: "Interactive Interview Coach",
                    desc: "Generate role- and difficulty-calibrated HR, technical, and project questions, submit answers, and receive rubric-based coaching feedback.",
                    href: "/features#interview-coach",
                  },
                  {
                    icon: FlaskConical,
                    title: "ML Career Insights & Risk Engine",
                    desc: "Dedicated FastAPI + scikit-learn service for TF-IDF job matching and suspicious job posting risk classification with documented evaluation metrics.",
                    href: "/features#ml-insights",
                  },
                  {
                    icon: Layers,
                    title: "Career Roadmap & Skill Tracking",
                    desc: "Map declared skills, resume evidence, and GitHub signals into weekly milestones and verifiable portfolio projects.",
                    href: "/features#career-roadmap",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <Link
                      key={card.title}
                      href={card.href}
                      className="p-6 rounded-2xl bg-card border border-border sb-card-interactive group flex flex-col justify-between"
                    >
                      <div>
                        <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit mb-5 transition-transform duration-200 group-hover:scale-105">
                          <Icon className="h-6 w-6" />
                        </div>
                        <h3 className="text-lg font-bold mb-2">{card.title}</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">{card.desc}</p>
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <span>Explore capability</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-20 border-t border-border">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6">
            <ScrollReveal className="text-center max-w-2xl mx-auto mb-14">
              <h2 className="text-3xl font-bold tracking-tight mb-3">How SkillBridge AI Works</h2>
              <p className="text-muted-foreground">
                Every workflow connects real user artifacts to persistent database history and reproducible evaluation.
              </p>
            </ScrollReveal>

            <ScrollReveal>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    step: "01",
                    title: "Connect Resume or Repo",
                    desc: "Upload a resume (PDF/DOCX/image) or submit a public GitHub repository URL.",
                  },
                  {
                    step: "02",
                    title: "Deterministic + AI Audit",
                    desc: "Run verifiable formatting, security, and structure checks paired with schema-validated AI analysis.",
                  },
                  {
                    step: "03",
                    title: "ML & Job Alignment",
                    desc: "Measure TF-IDF similarity against target jobs and screen suspicious postings for scam patterns.",
                  },
                  {
                    step: "04",
                    title: "Iterate, Export & Practice",
                    desc: "Edit structured resumes, export clean A4 PDFs, practice mock interviews, and track milestones.",
                  },
                ].map((item) => (
                  <div key={item.step} className="p-6 rounded-2xl bg-card border border-border sb-card-interactive group">
                    <span className="inline-block font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-primary/10 text-primary mb-4 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      STEP {item.step}
                    </span>
                    <h3 className="text-base font-bold mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Comparison & Security */}
        <section className="py-20 border-t border-border bg-card/40">
          <div className="container mx-auto max-w-7xl px-4 sm:px-6 grid lg:grid-cols-2 gap-10 items-start">
            <div className="p-8 rounded-2xl bg-card border border-border sb-card-interactive space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <ShieldCheck className="h-4 w-4" />
                <span>Privacy &amp; Security Architecture</span>
              </div>
              <h2 className="text-2xl font-bold">Built with strict ownership and zero code execution</h2>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {[
                  "Strict userId ownership checks on every resume, analysis, scan, and roadmap query.",
                  "HttpOnly SameSite=Lax JWT cookies, bcrypt password hashing, and PKCE Google OAuth.",
                  "Immediate in-memory secret redaction ([REDACTED_SECRET]) during GitHub scanning.",
                  "Untrusted repository README and source snippets are isolated in prompt delimiters.",
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/security"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <Lock className="h-4 w-4 transition-transform duration-150 group-hover:scale-110" />
                <span>Read Security Practices</span>
              </Link>
            </div>

            <div className="p-8 rounded-2xl bg-card border border-border sb-card-interactive space-y-5">
              <h2 className="text-2xl font-bold">Why SkillBridge AI 2.0 Stands Apart</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2.5 pr-4">Capability</th>
                      <th className="py-2.5 px-3">Generic AI Wrapper</th>
                      <th className="py-2.5 pl-3 text-primary">SkillBridge AI 2.0</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs sm:text-sm">
                    <tr className="hover:bg-primary/5 transition-colors">
                      <td className="py-3 pr-4 font-medium">ATS Scoring</td>
                      <td className="py-3 px-3 text-muted-foreground">Opaque single number</td>
                      <td className="py-3 pl-3 font-semibold">Deterministic rubric + AI review</td>
                    </tr>
                    <tr className="hover:bg-primary/5 transition-colors">
                      <td className="py-3 pr-4 font-medium">GitHub Portfolio</td>
                      <td className="py-3 px-3 text-muted-foreground">Not supported</td>
                      <td className="py-3 pl-3 font-semibold">File-evidence + secret scanning</td>
                    </tr>
                    <tr className="hover:bg-primary/5 transition-colors">
                      <td className="py-3 pr-4 font-medium">Job Fraud Screening</td>
                      <td className="py-3 px-3 text-muted-foreground">None</td>
                      <td className="py-3 pl-3 font-semibold">Scikit-learn classifier + FastAPI</td>
                    </tr>
                    <tr className="hover:bg-primary/5 transition-colors">
                      <td className="py-3 pr-4 font-medium">Missing Credentials</td>
                      <td className="py-3 px-3 text-muted-foreground">Fake mock data</td>
                      <td className="py-3 pl-3 font-semibold">Explicit unconfigured state</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-20 border-t border-border">
          <div className="container mx-auto max-w-4xl px-4 sm:px-6">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tight mb-2">Frequently Asked Questions</h2>
              <p className="text-muted-foreground text-sm">
                Transparent answers on scoring methodology, data privacy, and academic ML reproducibility.
              </p>
            </div>
            <div className="space-y-4">
              {FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group p-5 rounded-2xl bg-card border border-border open:border-primary/40 hover:border-primary/30 transition-colors"
                >
                  <summary className="flex items-center justify-between gap-3 font-semibold cursor-pointer list-none">
                    <span className="flex items-center gap-2.5">
                      <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                      <span>{item.q}</span>
                    </span>
                    <span className="text-xs font-mono text-muted-foreground group-open:rotate-45 transition-transform duration-200">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed pl-6">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 border-t border-border bg-primary/5">
          <div className="container mx-auto max-w-4xl px-4 sm:px-6 text-center space-y-5">
            <h2 className="text-3xl font-bold tracking-tight">
              Ready to benchmark your resume and repositories?
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm sm:text-base">
              Create an account to upload your resume, run a GitHub repository audit, and track your career roadmap.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold sb-cta-primary shadow-md"
              >
                <span>Create Free Account</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border bg-card font-semibold sb-cta-secondary"
              >
                <span>View Usage Limits</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
