"use client";
import Link from "next/link";
import { useState } from "react";
import { useNow, useUserData, userActions } from "@/lib/user-store";
import { deckStats, pickNext } from "@/lib/learn/study";
import type { WordCard } from "@/lib/learn/words";

/** Spaced-repetition flashcards (Leitner boxes) over a chapter's stored word meanings. Progress stays on this device / account. */
export function WordFlashcards({ deck, chapter }: { deck: WordCard[]; chapter: number }) {
  const { cards } = useUserData();
  const now = useNow();
  const [shown, setShown] = useState(false);
  const [session, setSession] = useState({ right: 0, wrong: 0 });
  if (!now) return <div className="h-64 rounded-2xl border border-sand bg-cream" aria-hidden />;

  const stats = deckStats(deck, cards ?? {}, now);
  const card = pickNext(deck, cards ?? {}, now);
  const answer = (correct: boolean) => {
    if (!card) return;
    userActions.reviewCard(card.id, correct);
    setSession((s) => (correct ? { ...s, right: s.right + 1 } : { ...s, wrong: s.wrong + 1 }));
    setShown(false);
  };

  return (
    <div>
      <ul className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4" aria-label="Deck progress">
        {[["Due now", stats.due], ["New", stats.fresh], ["Learning", stats.learning], ["Known", stats.known]].map(([k, v]) => (
          <li key={k} className="rounded-lg border border-sand bg-white/80 p-2"><p className="text-lg font-semibold text-navy">{v}</p><p className="text-muted">{k}</p></li>
        ))}
      </ul>

      {card ? (
        <div className="mt-6 rounded-2xl border border-sand bg-white/90 p-6 text-center shadow-sm" aria-live="polite">
          <p className="text-xs uppercase tracking-wide text-muted">
            From verse <Link className="underline" href={`/chapters/${card.ref.replace(".", "/")}`}>{card.ref}</Link>
          </p>
          <p lang="sa-Latn" className="mt-3 font-serif text-3xl text-navy">{card.iast}</p>
          {shown ? (
            <>
              <div className="mt-4 space-y-1">
                {card.en && <p className="text-lg">{card.en}</p>}
                {card.mr && <p lang="mr" className="text-lg text-muted">{card.mr}</p>}
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => answer(false)} className="rounded-full border border-sand px-5 py-2 text-navy hover:bg-parchment">Not yet <span lang="mr" className="text-muted">· अजून नाही</span></button>
                <button type="button" onClick={() => answer(true)} className="rounded-full bg-navy px-5 py-2 text-cream hover:bg-royal">I knew it <span lang="mr">· माहीत होते</span></button>
              </div>
            </>
          ) : (
            <button type="button" onClick={() => setShown(true)} className="mt-6 rounded-full border border-saffron px-5 py-2 text-navy hover:bg-parchment">
              Show meaning <span lang="mr" className="text-muted">· अर्थ दाखवा</span>
            </button>
          )}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center text-emerald-900">
          {stats.total === 0 ? "This chapter has no stored word meanings yet." : "All caught up — no cards are due. Come back later, or study another chapter."}
          {chapter < 18 && stats.total > 0 && <p className="mt-2"><Link className="underline" href={`/learn/words/${chapter + 1}`}>Chapter {chapter + 1} words →</Link></p>}
        </div>
      )}
      {(session.right + session.wrong) > 0 && (
        <p className="mt-3 text-center text-sm text-muted">This session: {session.right} known, {session.wrong} to revisit (missed words return in about 10 minutes).</p>
      )}
    </div>
  );
}
