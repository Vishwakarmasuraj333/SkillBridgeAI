import Link from "next/link";
import { ArrowLeft, Home } from "lucide-react";
import { SkillBridgeLogo } from "@/components/brand/SkillBridgeLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-6 text-center">
      <SkillBridgeLogo size="lg" className="mb-8" />
      <div className="max-w-md space-y-4 p-8 rounded-2xl bg-card border border-border shadow-xl">
        <span className="inline-block px-3 py-1 rounded-full text-xs font-mono font-bold bg-primary/10 text-primary border border-primary/20">
          404 • PAGE NOT FOUND
        </span>
        <h1 className="text-2xl font-bold tracking-tight">We could not locate this page</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          The route you requested does not exist or may have moved during the SkillBridge AI 2.0 upgrade.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:opacity-95 transition-all"
          >
            <Home className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl border border-border hover:bg-secondary transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Open Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
