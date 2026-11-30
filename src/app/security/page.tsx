import type { Metadata } from "next";
import { LegalPageTemplate } from "@/components/public/LegalPageTemplate";

export const metadata: Metadata = {
  title: "Security Practices",
  description: "Authentication, authorization, SSRF protection, and secret redaction controls in SkillBridge AI.",
};

export default function SecurityPage() {
  return (
    <LegalPageTemplate
      badge="SECURITY PRACTICES"
      title="Application & Data Security"
      updatedAt="2026-11-30"
      notice="Describes implemented security controls in SkillBridge AI 2.0."
      sections={[
        {
          heading: "1. Authentication & Session Protection",
          paragraphs: [
            "Passwords are hashed with bcryptjs. Session JWTs are stored in HttpOnly, SameSite=Lax cookies (with Secure enabled in production). Google OAuth uses Authorization Code + PKCE (S256) and verified OpenID Connect ID tokens.",
          ],
        },
        {
          heading: "2. GitHub Analyzer Isolation & SSRF Controls",
          paragraphs: [
            "Repository URLs are strictly validated against github.com/{owner}/{repo}. Outbound requests target only api.github.com with bounded timeouts and file limits. SkillBridge AI never clones repositories or executes untrusted code.",
          ],
        },
        {
          heading: "3. Prompt Injection & Secret Redaction",
          paragraphs: [
            "Untrusted repository content is wrapped in explicit delimiters and validated against strict Zod output schemas. Detected credential patterns are redacted in memory before storage.",
          ],
        },
      ]}
    />
  );
}
