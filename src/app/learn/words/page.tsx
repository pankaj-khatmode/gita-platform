import type { Metadata } from "next";
import Link from "next/link";
import { CHAPTERS } from "@/lib/content";
import { wordDeck } from "@/lib/learn/words";

export const metadata: Metadata = { title: "Sanskrit words", description: "Spaced-repetition flashcards for the Sanskrit words of every Bhagavad Gita chapter." };

export default function WordsIndexPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-sm text-muted"><Link className="underline" href="/learn">Learn</Link></p>
      <h1 className="mt-1 font-serif text-4xl text-navy">Sanskrit words <span lang="mr" className="text-2xl text-muted">· संस्कृत शब्द</span></h1>
      <p className="mt-2 max-w-prose text-muted">Learn the vocabulary of the Gītā chapter by chapter. Cards use the word meanings shown on each verse page; your progress is saved on this device (and to your account when signed in).</p>
      <ul className="reveal mt-6 grid gap-3 sm:grid-cols-2">
        {CHAPTERS.map((c) => (
          <li key={c.chapter}>
            <Link href={`/learn/words/${c.chapter}`} className="block rounded-xl border border-sand bg-white/80 p-4 hover:border-gold hover:bg-parchment">
              <p className="font-serif text-lg text-navy">{c.chapter}. {c.nameIast}</p>
              <p className="text-sm text-muted">{wordDeck(c.chapter).length} words · {c.verses.length} verses</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
