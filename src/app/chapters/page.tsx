import type { Metadata } from "next";
import { CHAPTERS } from "@/lib/content";
import { ChapterCard } from "@/components/ChapterCard";

export const metadata: Metadata = { title: "Chapters", description: "All 18 chapters of the Bhagavad Gita with 700 verses." };

export default function ChaptersPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Chapters <span lang="mr" className="text-2xl text-muted">· अध्याय</span></h1>
      <p className="mt-2 text-muted">18 chapters · 700 verses (Śaṅkara / Gita Press numbering)</p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CHAPTERS.map((c) => <li key={c.chapter}><ChapterCard chapter={c} /></li>)}
      </ul>
    </div>
  );
}
