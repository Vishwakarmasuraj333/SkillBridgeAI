import type { Metadata } from "next";
import { LegalPageTemplate } from "@/components/public/LegalPageTemplate";

export const metadata: Metadata = {
  title: "Cookie Notice",
  description: "How SkillBridge AI uses strictly necessary session and OAuth cookies.",
};

export default function CookiesPage() {
  return (
    <LegalPageTemplate
      badge="COOKIE NOTICE"
      title="Cookie & Local Storage Notice"
      updatedAt="2026-11-30"
      notice="This notice reflects actual cookies and browser storage used by the application."
      sections={[
        {
          heading: "1. Strictly Necessary Authentication Cookies",
          paragraphs: [
            "SkillBridge AI sets an HttpOnly, SameSite=Lax JWT session cookie named 'token' upon login or registration to authenticate server and API requests.",
            "During Google OAuth sign-in, temporary HttpOnly cookies ('oauth_google_state', 'oauth_google_verifier', 'oauth_google_redirect') are set for 10 minutes to validate PKCE and prevent CSRF attacks, then deleted immediately upon callback.",
          ],
        },
        {
          heading: "2. Browser Storage for Preferences",
          paragraphs: [
            "Your light/dark UI theme selection is stored in localStorage ('skillbridge_theme') and optionally synced to your user profile in the database when signed in.",
          ],
        },
      ]}
    />
  );
}
