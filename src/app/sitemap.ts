import type { MetadataRoute } from "next";
import { BLOG_ARTICLES } from "@/lib/blog-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const staticRoutes = [
    "",
    "/features",
    "/solutions",
    "/pricing",
    "/blog",
    "/about",
    "/contact",
    "/help",
    "/faq",
    "/status",
    "/privacy",
    "/terms",
    "/cookies",
    "/security",
    "/policy",
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...BLOG_ARTICLES.map((article) => ({
      url: `${baseUrl}/blog/${article.slug}`,
      lastModified: new Date(article.publishedAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
