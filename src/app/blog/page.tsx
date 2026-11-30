"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Clock, Calendar, ArrowRight, BookOpen } from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { BLOG_ARTICLES, estimateReadingTimeMinutes } from "@/lib/blog-data";

const CATEGORIES = [
  "All",
  "Resume & ATS",
  "GitHub & Engineering",
  "Interview Prep",
  "Machine Learning",
  "Job Safety",
] as const;

const PAGE_SIZE = 4;

export default function BlogIndexPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BLOG_ARTICLES.filter((a) => {
      const catMatch = category === "All" || a.category === category;
      const textMatch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      <PublicNavbar />
      <main className="flex-1 container mx-auto max-w-6xl px-4 sm:px-6 py-16 space-y-10">
        <div className="max-w-3xl space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
            <BookOpen className="h-3.5 w-3.5" />
            <span>EDITORIAL CAREER GUIDANCE</span>
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight">SkillBridge AI Engineering &amp; Career Blog</h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Practical editorial articles on ATS mechanics, developer portfolios, interview preparation, ML evaluation hygiene, and job posting safety.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search articles..."
              aria-label="Search blog articles"
              className="w-full h-11 pl-10 pr-4 rounded-xl border border-input bg-card text-sm text-foreground"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  category === cat
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {paginated.length === 0 ? (
          <div className="p-10 rounded-2xl bg-card border border-border text-center text-muted-foreground text-sm">
            No articles matched your search criteria.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {paginated.map((article) => (
              <article
                key={article.slug}
                className="p-6 rounded-2xl bg-card border border-border hover:border-primary/40 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                      {article.category}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {article.publishedAt}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {estimateReadingTimeMinutes(article)} min read
                    </span>
                  </div>
                  <h2 className="text-xl font-bold leading-snug">
                    <Link href={`/blog/${article.slug}`} className="hover:text-primary transition-colors">
                      {article.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">{article.summary}</p>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">SkillBridge Editorial Team</span>
                  <Link
                    href={`/blog/${article.slug}`}
                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                  >
                    <span>Read Guide</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setPage(num)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  currentPage === num
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                Page {num}
              </button>
            ))}
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
