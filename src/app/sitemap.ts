import type { MetadataRoute } from "next";
import { ALL_VERSES, CHAPTERS, TOPICS } from "@/lib/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return [
    ...["", "/chapters", "/daily", "/topics", "/search", "/ask", "/learn", "/about"].map((p) => ({ url: `${base}${p}` })),
    ...CHAPTERS.map((c) => ({ url: `${base}/chapters/${c.chapter}` })),
    ...ALL_VERSES.map((v) => ({ url: `${base}/chapters/${v.chapter}/${v.verse}` })),
    ...TOPICS.map((t) => ({ url: `${base}/topics/${t.slug}` })),
  ];
}
