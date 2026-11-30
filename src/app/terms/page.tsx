import type { Metadata } from "next";
import { LegalPageTemplate } from "@/components/public/LegalPageTemplate";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing use of SkillBridge AI career and developer intelligence tools.",
};

export default function TermsPage() {
  return (
    <LegalPageTemplate
      badge="TERMS OF SERVICE"
      title="Terms of Service"
      updatedAt="2026-11-30"
      notice="Draft Legal Text: Review with qualified legal counsel prior to production commercial launch."
      sections={[
        {
          heading: "1. Educational & Advisory Nature",
          paragraphs: [
            "SkillBridge AI provides ATS formatting estimates, job-matching analyses, GitHub engineering checklists, interview practice feedback, and ML risk classifications for informational and educational guidance. Outputs do not guarantee employment or hiring outcomes.",
          ],
        },
        {
          heading: "2. Acceptable Use",
          paragraphs: [
            "You agree not to abuse rate limits, attempt unauthorized access to other users' records, or submit repositories or documents you do not have permission to analyze.",
          ],
        },
        {
          heading: "3. Payment Terms",
          paragraphs: [
            "Optional paid plans, when Razorpay keys are configured, are fulfilled only upon server-side HMAC signature or webhook verification.",
          ],
        },
      ]}
    />
  );
}
