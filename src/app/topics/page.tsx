import type { Metadata } from "next";
import Link from "next/link";
import { getTopics } from "@/lib/content/guides-server";

export const metadata: Metadata = { title: "Topics", description: "Explore Bhagavad Gita verses by topic: karma yoga, devotion, anger, fear, peace, the soul and more." };

export default async function TopicsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Topics <span lang="mr" className="text-2xl text-muted">· विषय</span></h1>
      <p className="mt-2 max-w-prose text-muted">Editorial groupings of verses. Modern words like “anxiety” are used only to help you find verses; they are not Gītā terminology.</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
        {(await getTopics()).map((t) => (
          <li key={t.slug}>
            <Link href={`/topics/${t.slug}`} className="block h-full rounded-xl border border-sand bg-white/70 p-5 hover:border-gold">
              <p className="font-serif text-xl text-navy">{t.titleEn} <span lang="mr" className="text-base text-muted">· {t.titleMr}</span></p>
              <p className="mt-1 text-sm text-muted">{t.descriptionEn}</p>
              <p className="mt-2 text-xs text-saffron">{t.verses.length} verses</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
