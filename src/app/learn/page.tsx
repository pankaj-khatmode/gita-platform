import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CHAPTERS } from "@/lib/content";
import { QuizClient } from "./QuizClient";
import { getPublishedQuizzes } from "@/lib/content/published";

export const metadata: Metadata = { title: "Learn & Quiz", description: "Chapter-wise Bhagavad Gita quizzes at beginner, intermediate and advanced levels." };

export default async function LearnPage() {
  const quizzes = await getPublishedQuizzes();
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Learn <span lang="mr" className="text-2xl text-muted">· अभ्यास</span></h1>
      <p className="mt-2 text-muted">Every question is generated from the verified text — chapter names, verse counts, speakers and the Sanskrit itself.</p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link href="/learn/words" className="rounded-xl border border-sand bg-white/80 p-4 hover:border-gold hover:bg-parchment">
          <p className="font-serif text-lg text-navy">Sanskrit word cards <span lang="mr" className="text-base text-muted">· शब्द</span></p>
          <p className="text-sm text-muted">Spaced-repetition flashcards for every chapter&apos;s vocabulary.</p>
        </Link>
        <Link href="/chapters/2/47" className="rounded-xl border border-sand bg-white/80 p-4 hover:border-gold hover:bg-parchment">
          <p className="font-serif text-lg text-navy">Memorise a verse <span lang="mr" className="text-base text-muted">· पाठांतर</span></p>
          <p className="text-sm text-muted">On any verse page, open “Memorise this verse” to hide words step by step.</p>
        </Link>
      </div>
      <div className="mt-8"><Suspense fallback={<p>Loading…</p>}><QuizClient /></Suspense></div>
      <section className="mt-10">
        <h2 className="font-serif text-xl text-navy">Chapter quizzes</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {CHAPTERS.map((c) => <li key={c.chapter}><Link href={`/learn?chapter=${c.chapter}`} className="rounded-full border border-sand px-3 py-1 text-sm text-navy hover:bg-parchment">{c.chapter}. {c.nameIast}</Link></li>)}
        </ul>
        {quizzes.length > 0 && (
          <>
            <h2 className="mt-8 font-serif text-xl text-navy">Editor-written quizzes</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {quizzes.map((q) => <li key={q.id}><Link href={`/learn?quiz=${q.id}`} className="rounded-full border border-sand px-3 py-1 text-sm text-navy hover:bg-parchment">{q.title} · {q.level}</Link></li>)}
            </ul>
          </>
        )}
        <p className="mt-6 text-sm text-muted">Memorisation practice: open any verse and use “Memorise this verse” and “Repeat verse” in the audio player (where recordings exist), or try the advanced fill-in-the-blank quiz.</p>
      </section>
    </div>
  );
}
