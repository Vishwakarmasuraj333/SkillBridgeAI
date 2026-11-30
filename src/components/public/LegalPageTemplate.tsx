import Link from "next/link";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";

export function LegalPageTemplate({
  badge,
  title,
  updatedAt,
  notice,
  sections,
}: {
  badge: string;
  title: string;
  updatedAt: string;
  notice: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
}) {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-4xl px-4 sm:px-6 py-16 space-y-8">
        <header className="space-y-3 border-b border-border pb-6">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            {badge}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{title}</h1>
          <p className="text-xs text-muted-foreground font-mono">Last reviewed: {updatedAt}</p>
          <p className="text-xs text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
            {notice}
          </p>
        </header>

        <div className="space-y-8">
          {sections.map((sec) => (
            <section key={sec.heading} className="space-y-2.5">
              <h2 className="text-xl font-bold">{sec.heading}</h2>
              {sec.paragraphs.map((p, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="pt-6 border-t border-border text-xs text-muted-foreground flex flex-wrap gap-4">
          <Link href="/privacy" className="hover:text-primary">Privacy</Link>
          <Link href="/terms" className="hover:text-primary">Terms</Link>
          <Link href="/cookies" className="hover:text-primary">Cookies</Link>
          <Link href="/security" className="hover:text-primary">Security</Link>
          <Link href="/policy" className="hover:text-primary">Responsible AI Policy</Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
