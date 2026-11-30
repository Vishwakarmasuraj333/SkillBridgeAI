import type { Metadata } from "next";
import { LegalPageTemplate } from "@/components/public/LegalPageTemplate";

export const metadata: Metadata = {
  title: "Responsible AI Policy",
  description: "Transparency, grounding, and anti-fabrication commitments in SkillBridge AI.",
};

export default function PolicyPage() {
  return (
    <LegalPageTemplate
      badge="RESPONSIBLE AI POLICY"
      title="Responsible AI & Academic Integrity"
      updatedAt="2026-11-30"
      notice="Reflects SkillBridge AI prompt design, ML evaluation standards, and deterministic guardrails."
      sections={[
        {
          heading: "1. No Fabricated Qualifications",
          paragraphs: [
            "AI resume rewriting and cover letter prompts explicitly forbid inventing employers, job titles, degrees, or unverified metrics.",
          ],
        },
        {
          heading: "2. Honest Scoring & Unconfigured Transparency",
          paragraphs: [
            "When external AI credentials are missing, production routes return an explicit configuration error rather than silently returning fabricated mock scores.",
          ],
        },
        {
          heading: "3. Reproducible Machine Learning Reporting",
          paragraphs: [
            "ML benchmarks clearly separate curated synthetic test fixtures from full-dataset evaluations and report Precision, Recall, F1, ROC-AUC, and confusion matrices without leakage.",
          ],
        },
      ]}
    />
  );
}
