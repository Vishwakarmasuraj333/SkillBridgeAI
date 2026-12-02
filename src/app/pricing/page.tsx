import type { Metadata } from "next";
import Link from "next/link";
import { Check, Info, ArrowRight } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Transparent SkillBridge AI usage limits, free academic/portfolio tier, and optional Razorpay billing configuration.",
};

export default function PricingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-14">
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            TRANSPARENT USAGE &amp; PLANS
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight">Simple, Honest Access</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            All core workflows run on the free plan with fair rate limits. Optional Razorpay checkout is supported only when server payment keys are configured.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <div className="p-8 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Standard Workspace</h2>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">FREE</span>
              </div>
              <p className="text-3xl font-extrabold">₹0 <span className="text-sm font-normal text-muted-foreground">/ forever</span></p>
              <p className="text-sm text-muted-foreground">
                Ideal for students, MSc IT evaluations, and individual job seekers.
              </p>
              <ul className="space-y-2.5 text-sm">
                {[
                  "Resume upload & deterministic ATS rubric",
                  "Structured Resume Builder & A4 PDF export",
                  "Public GitHub Repository Analyzer (rate-limited)",
                  "ML Job Risk Classifier & TF-IDF Similarity",
                  "Persistent analysis, interview & scan history",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-95 transition-all"
            >
              <span>Create Free Account</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="p-8 rounded-2xl bg-card border border-primary/40 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Pro Templates &amp; Extended Quotas</h2>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-secondary text-foreground border border-border">OPTIONAL</span>
              </div>
              <p className="text-3xl font-extrabold">₹199 <span className="text-sm font-normal text-muted-foreground">/ year (when Razorpay configured)</span></p>
              <p className="text-sm text-muted-foreground">
                Server-verified Razorpay order &amp; webhook upgrade for production SaaS deployments.
              </p>
              <ul className="space-y-2.5 text-sm">
                {[
                  "Everything in Standard Workspace",
                  "Watermark-free resume HTML & PDF exports",
                  "Priority AI usage tracking & extended quotas",
                  "HMAC-verified server-side payment fulfillment",
                  "Full billing receipt history in Dashboard",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/login?redirect=%2Fdashboard%2Fbilling"
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-border bg-secondary font-semibold hover:bg-muted transition-all"
            >
              <span>Sign In to View Billing</span>
            </Link>
          </div>
        </div>

        <div className="max-w-4xl mx-auto p-6 rounded-2xl bg-card border border-border flex items-start gap-3 text-sm text-muted-foreground">
          <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <p>
            <strong>Billing Transparency:</strong> SkillBridge AI never activates premium entitlements from client-side callbacks alone. Upgrades require valid server-side HMAC signature verification via <code className="font-mono text-xs">/api/payments/razorpay/verify</code> or verified webhooks.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
