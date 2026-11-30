import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Frequently asked questions about SkillBridge AI 2.0 features, privacy, ML models, and setup.",
};

const FAQ_ITEMS = [
  {
    q: "How is the ATS score calculated?",
    a: "It combines a deterministic 100-point rubric (contact links, standard headings, word count range, quantified metrics, action verbs, and bullet formatting) with semantic Gemini evaluation when configured.",
  },
  {
    q: "Can I export my built resume to PDF?",
    a: "Yes. Every document in the Resume Builder supports A4 PDF export generated via pdf-lib with template-specific typography and color themes.",
  },
  {
    q: "Does Google OAuth work without credentials?",
    a: "No. Google OAuth requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. When unconfigured, SkillBridge AI displays an explicit setup message instead of simulating login.",
  },
  {
    q: "What dataset powers the Job Posting Risk Classifier?",
    a: "By default, the repository includes a 30-row curated synthetic test fixture for reproducible CI/software verification, and supports passing any EMSCAD-compatible CSV dataset to ml-service/scripts/train_job_risk.py.",
  },
];

export default function FaqPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-8">
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">Frequently Asked Questions</h1>
          <p className="text-sm text-muted-foreground">Clear answers about how SkillBridge AI 2.0 operates.</p>
        </div>
        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <div key={item.q} className="p-6 rounded-2xl bg-card border border-border space-y-2">
              <h2 className="font-bold flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                <span>{item.q}</span>
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed pl-6">{item.a}</p>
            </div>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
