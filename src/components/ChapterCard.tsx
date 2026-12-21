import Link from "next/link";
import type { Chapter } from "@/lib/content/types";

export function ChapterCard({ chapter }: { chapter: Chapter }) {
  return (
    <Link href={`/chapters/${chapter.chapter}`} className="group flex h-full flex-col rounded-xl border border-sand bg-white/70 p-5 transition-colors hover:border-gold hover:bg-white">
      <div className="flex items-baseline justify-between">
        <span className="font-serif text-3xl text-gold">{chapter.chapter}</span>
        <span className="text-xs text-muted">{chapter.verseCount} verses · <span lang="mr">{chapter.verseCount} श्लोक</span></span>
      </div>
      <p lang="sa" className="deva mt-2 text-xl text-navy">{chapter.nameSanskrit}</p>
      <p className="iast text-sm text-muted">{chapter.nameIast}</p>
      <p className="mt-2 font-serif text-navy">{chapter.titleEnglish}</p>
      <p lang="mr" className="text-sm text-muted">{chapter.titleMarathi}</p>
    </Link>
  );
}
