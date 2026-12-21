import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ALL_VERSES, getCuration, getVerse } from "@/lib/content";
import { VerseReader } from "@/components/verse/VerseReader";
import { getPublishedOverlay } from "@/lib/content/published";

export function generateStaticParams() {
  return ALL_VERSES.map((v) => ({ chapter: String(v.chapter), verse: String(v.verse) }));
}

export async function generateMetadata({ params }: PageProps<"/chapters/[chapter]/[verse]">): Promise<Metadata> {
  const p = await params;
  const v = getVerse(Number(p.chapter), Number(p.verse));
  if (!v) return {};
  const cur = getCuration(v.ref);
  return {
    title: `Bhagavad Gita ${v.ref}`,
    description: `${v.sanskrit.join(" ")} — ${cur?.translation.en ?? v.iast.join(" ")}`.slice(0, 300),
    alternates: { canonical: `/chapters/${v.chapter}/${v.verse}` },
  };
}

export default async function VersePage({ params }: PageProps<"/chapters/[chapter]/[verse]">) {
  const p = await params;
  const v = getVerse(Number(p.chapter), Number(p.verse));
  if (!v) notFound();
  return <VerseReader verse={v} published={await getPublishedOverlay(v.ref)} />;
}
