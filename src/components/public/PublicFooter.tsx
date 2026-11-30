import Link from "next/link";
import { SkillBridgeLogo } from "@/components/brand/SkillBridgeLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-card/60 mt-auto">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <SkillBridgeLogo size="md" showSubtitle />
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              An MSc IT career &amp; developer intelligence platform combining deterministic ATS heuristics, GitHub repository diagnostics, structured resume building, and reproducible scikit-learn experimentation.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/features" className="hover:text-primary transition-colors">Features</Link></li>
              <li><Link href="/solutions" className="hover:text-primary transition-colors">Solutions</Link></li>
              <li><Link href="/pricing" className="hover:text-primary transition-colors">Pricing</Link></li>
              <li><Link href="/dashboard/github-analyzer" className="hover:text-primary transition-colors">GitHub Analyzer</Link></li>
              <li><Link href="/dashboard/ml-insights" className="hover:text-primary transition-colors">ML Research Hub</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Resources</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/blog" className="hover:text-primary transition-colors">Engineering Blog</Link></li>
              <li><Link href="/about" className="hover:text-primary transition-colors">About &amp; Mission</Link></li>
              <li><Link href="/help" className="hover:text-primary transition-colors">Help Center</Link></li>
              <li><Link href="/faq" className="hover:text-primary transition-colors">FAQ</Link></li>
              <li><Link href="/contact" className="hover:text-primary transition-colors">Contact Us</Link></li>
              <li><Link href="/status" className="hover:text-primary transition-colors">System Status</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Trust &amp; Legal</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-primary transition-colors">Terms of Service</Link></li>
              <li><Link href="/security" className="hover:text-primary transition-colors">Security Practices</Link></li>
              <li><Link href="/cookies" className="hover:text-primary transition-colors">Cookie Notice</Link></li>
              <li><Link href="/policy" className="hover:text-primary transition-colors">Responsible AI Policy</Link></li>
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
