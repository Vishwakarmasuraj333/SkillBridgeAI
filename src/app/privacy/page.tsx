import type { Metadata } from "next";
import { LegalPageTemplate } from "@/components/public/LegalPageTemplate";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How SkillBridge AI handles resumes, analyses, GitHub scan metadata, and account deletion.",
};

export default function PrivacyPage() {
  return (
    <LegalPageTemplate
      badge="PRIVACY POLICY"
      title="Privacy Policy"
      updatedAt="2026-11-30"
      notice="Draft Policy Notice: This policy accurately reflects the implemented database and API behaviors of SkillBridge AI 2.0 and should be reviewed by qualified legal counsel before commercial deployment."
      sections={[
        {
          heading: "1. Data Stored in Your Account",
          paragraphs: [
            "When you register, SkillBridge AI stores your display name, email address, bcrypt-hashed password (or verified OAuth provider ID), theme preference, and career artifacts you explicitly submit (uploaded resume text, resume builder drafts, job descriptions, interview sessions, GitHub scan reports, and career roadmaps).",
          ],
        },
        {
          heading: "2. External AI & API Processing",
          paragraphs: [
            "When GEMINI_API_KEY or OPENAI_API_KEY is configured, resume text or bounded repository evidence is transmitted to the configured AI provider solely to produce your requested analysis. We do not log full resume payloads in server error logs.",
          ],
        },
        {
          heading: "3. GitHub Repository Scanning & Secret Redaction",
          paragraphs: [
            "The GitHub Repository Analyzer inspects public repository metadata and bounded file contents via GitHub's REST API. Potential secret values matched by our scanner are immediately replaced with [REDACTED_SECRET] and are never stored in the database.",
          ],
        },
        {
          heading: "4. Account & Data Deletion",
          paragraphs: [
            "You may delete individual history items, resumes, or scans at any time, or permanently delete your entire account and associated records from Settings -> Security.",
          ],
        },
      ]}
    />
  );
}
