import Link from "next/link";
import { SkillBridgeLogo } from "@/components/brand/SkillBridgeLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card/60 mt-auto">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex rounded-xl">
              <SkillBridgeLogo size="md" showSubtitle />
            </Link>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              An MSc IT career &amp; developer intelligence platform combining deterministic ATS heuristics, GitHub repository diagnostics, structured resume building, and reproducible scikit-learn experimentation.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/features" className="sb-footer-link hover:text-primary">Features</Link></li>
              <li><Link href="/solutions" className="sb-footer-link hover:text-primary">Solutions</Link></li>
              <li><Link href="/pricing" className="sb-footer-link hover:text-primary">Pricing</Link></li>
              <li><Link href="/login?redirect=%2Fdashboard%2Fgithub-analyzer" className="sb-footer-link hover:text-primary">GitHub Analyzer</Link></li>
              <li><Link href="/login?redirect=%2Fdashboard%2Fml-insights" className="sb-footer-link hover:text-primary">ML Research Hub</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Resources</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/blog" className="sb-footer-link hover:text-primary">Engineering Blog</Link></li>
              <li><Link href="/about" className="sb-footer-link hover:text-primary">About &amp; Mission</Link></li>
              <li><Link href="/help" className="sb-footer-link hover:text-primary">Help Center</Link></li>
              <li><Link href="/faq" className="sb-footer-link hover:text-primary">FAQ</Link></li>
              <li><Link href="/contact" className="sb-footer-link hover:text-primary">Contact Us</Link></li>
              <li><Link href="/status" className="sb-footer-link hover:text-primary">System Status</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Trust &amp; Legal</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/privacy" className="sb-footer-link hover:text-primary">Privacy Policy</Link></li>
              <li><Link href="/terms" className="sb-footer-link hover:text-primary">Terms of Service</Link></li>
              <li><Link href="/security" className="sb-footer-link hover:text-primary">Security Practices</Link></li>
              <li><Link href="/cookies" className="sb-footer-link hover:text-primary">Cookie Notice</Link></li>
              <li><Link href="/policy" className="sb-footer-link hover:text-primary">Responsible AI Policy</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} SkillBridge AI. Built for transparent, evidence-based career intelligence.</p>
          <p className="font-mono">Next.js App Router • Prisma MySQL • FastAPI ML</p>
        </div>
      </div>
    </footer>
  );
}
