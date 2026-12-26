import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TOPICS, getCuration, getVerseByRef } from "@/lib/content";
import { getTopics } from "@/lib/content/guides-server";

const getTopic = async (slug: string) => (await getTopics()).find((t) => t.slug === slug);
import { VerseListItem } from "@/components/verse/VerseListItem";

export function generateStaticParams() {
  return TOPICS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: PageProps<"/topics/[slug]">): Promise<Metadata> {
  const t = await getTopic((await params).slug);
  return t ? { title: `${t.titleEn} — Bhagavad Gita verses`, description: t.descriptionEn } : {};
}

export default async function TopicPage({ params }: PageProps<"/topics/[slug]">) {
  const t = await getTopic((await params).slug);
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/topics" className="hover:underline">Topics</Link> › {t.titleEn}</nav>
      <h1 className="mt-2 font-serif text-4xl text-navy">{t.titleEn} <span lang="mr" className="text-2xl text-muted">· {t.titleMr}</span></h1>
      <p className="mt-3">{t.descriptionEn}</p>
      <p lang="mr" className="mt-1 text-muted">{t.descriptionMr}</p>
      <ol className="mt-8 grid gap-3">
        {t.verses.map(({ ref }) => {
          const v = getVerseByRef(ref)!;
          return <VerseListItem key={ref} verse={v} note={getCuration(ref)?.origin === "editorial" ? "with study notes" : undefined} />;
        })}
      </ol>
      <p className="mt-6 text-xs text-muted">Topic groupings are editorial. Every reference here is automatically checked against the Sanskrit text.</p>
    </div>
  );
}
