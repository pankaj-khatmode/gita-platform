import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CHAPTERS, getChapter } from "@/lib/content";
import { wordDeck } from "@/lib/learn/words";
import { DraftBadge } from "@/components/ui/Badge";
import { WordFlashcards } from "@/components/learn/WordFlashcards";

export function generateStaticParams() {
  return CHAPTERS.map((c) => ({ chapter: String(c.chapter) }));
}

export async function generateMetadata({ params }: PageProps<"/learn/words/[chapter]">): Promise<Metadata> {
  const ch = getChapter(Number((await params).chapter));
  return ch ? { title: `Sanskrit words — Chapter ${ch.chapter}`, description: `Flashcards for the Sanskrit words of Bhagavad Gita chapter ${ch.chapter}, ${ch.nameIast}.` } : {};
}

export default async function WordDeckPage({ params }: PageProps<"/learn/words/[chapter]">) {
  const n = Number((await params).chapter);
  const ch = getChapter(n);
  if (!ch) notFound();
  const deck = wordDeck(n);
  const allReviewed = deck.length > 0 && deck.every((c) => c.reviewed);
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm text-muted"><Link className="underline" href="/learn/words">Sanskrit words</Link> · Chapter {n}</p>
      <h1 className="mt-1 font-serif text-3xl text-navy">{ch.nameIast} <span lang="mr" className="text-xl text-muted">· शब्द अभ्यास</span></h1>
      <p className="mt-2 text-muted">
        {deck.length} words from the word-by-word meanings of chapter {n}, each shown once (at its first verse). Say the meaning aloud, then check.
        Words you know come back after 1, 2, 4, 8 and 16 days.
      </p>
      {!allReviewed && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted"><DraftBadge ai /> Meanings are drafts awaiting scholarly review — check the verse page when in doubt.</p>}
      <div className="mt-6"><WordFlashcards deck={deck} chapter={n} /></div>
    </div>
  );
}
