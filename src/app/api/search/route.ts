import { search } from "@/lib/search";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.length > 200) return Response.json({ error: "Query too long" }, { status: 400 });
  const r = search(q, 30);
  return Response.json({ query: r.query, direct: r.direct, chapters: r.chapters, topics: r.topics.map((t) => ({ slug: t.slug, titleEn: t.titleEn, titleMr: t.titleMr })), hits: r.hits });
}
