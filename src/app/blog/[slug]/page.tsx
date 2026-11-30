import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, Share2 } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { BLOG_ARTICLES, estimateReadingTimeMinutes } from "@/lib/blog-data";

export async function generateStaticParams() {
  return BLOG_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = BLOG_ARTICLES.find((a) => a.slug === slug);
  if (!article) {
    return { title: "Article Not Found" };
  }
  return {
    title: article.title,
    description: article.summary,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: {
      title: article.title,
      description: article.summary,
      type: "article",
      publishedTime: article.publishedAt,
    },
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = BLOG_ARTICLES.find((a) => a.slug === slug);
  if (!article) {
    notFound();
  }

  const readMinutes = estimateReadingTimeMinutes(article);
  const related = BLOG_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);
  const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const shareUrl = `${appUrl}/blog/${article.slug}`;

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-5xl px-4 sm:px-6 py-14">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to all articles</span>
        </Link>

        <div className="grid lg:grid-cols-3 gap-10 items-start">
          <article className="lg:col-span-2 space-y-8">
            <header className="space-y-4 pb-6 border-b border-border">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                {article.category} • Editorial Guidance
              </span>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {article.title}
              </h1>
              <p className="text-muted-foreground leading-relaxed">{article.summary}</p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
                <span>By SkillBridge Editorial Team</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {article.publishedAt}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {readMinutes} min read
                </span>
              </div>
            </header>

            <div className="space-y-8">
              {article.sections.map((section, idx) => (
                <section
                  key={section.heading}
                  id={`section-${idx + 1}`}
                  className="space-y-3 scroll-mt-24"
                >
                  <h2 className="text-xl font-bold">{section.heading}</h2>
                  {section.body.map((para, pIdx) => (
                    <p key={pIdx} className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                      {para}
                    </p>
                  ))}
                </section>
              ))}
            </div>

            <div className="p-5 rounded-2xl bg-card border border-border flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Share2 className="h-4 w-4 text-primary" />
                <span>Share this guide</span>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-secondary"
                >
                  LinkedIn
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-border hover:bg-secondary"
                >
                  X / Twitter
                </a>
              </div>
            </div>
          </article>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Table of Contents
              </h2>
              <ul className="space-y-2 text-sm">
                {article.sections.map((s, idx) => (
                  <li key={s.heading}>
                    <a
                      href={`#section-${idx + 1}`}
                      className="text-muted-foreground hover:text-primary transition-colors block"
                    >
                      {idx + 1}. {s.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-card border border-border space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Related Articles
              </h2>
              <ul className="space-y-3">
                {related.map((rel) => (
                  <li key={rel.slug}>
                    <Link
                      href={`/blog/${rel.slug}`}
                      className="text-sm font-semibold hover:text-primary transition-colors block"
                    >
                      {rel.title}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5">{rel.category}</p>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
