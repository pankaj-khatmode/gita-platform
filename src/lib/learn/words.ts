import { getChapter, getCuration } from "@/lib/content";

export type WordCard = { id: string; ref: string; iast: string; en: string; mr: string; reviewed: boolean };

/**
 * Flashcards built ONLY from the word-by-word meanings already stored for each verse of a chapter
 * (nothing is generated here). A word that recurs in the chapter (ca, arjuna, …) appears once, at first use.
 */
export function wordDeck(chapter: number): WordCard[] {
  const ch = getChapter(chapter);
  if (!ch) return [];
  const seen = new Set<string>();
  const deck: WordCard[] = [];
  for (const v of ch.verses) {
    const c = getCuration(v.ref);
    c?.wordMeanings.forEach((w, i) => {
      const key = w.iast.trim().toLowerCase();
      if (!key || !(w.en || w.mr) || seen.has(key)) return;
      seen.add(key);
      deck.push({ id: `${v.ref}#${i}`, ref: v.ref, iast: w.iast.trim(), en: w.en, mr: w.mr, reviewed: c.status === "verified" });
    });
  }
  return deck;
}
