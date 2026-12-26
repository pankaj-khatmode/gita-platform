import { describe, expect, it } from "vitest";
import { vi } from "vitest";
vi.mock("server-only", () => ({}));
import { wordDeck } from "@/lib/learn/words";
import { deckStats, maskLine, pickNext } from "@/lib/learn/study";
import { CHAPTERS, getCuration } from "@/lib/content";
import { nextCard, type CardState } from "@/lib/user-store";

describe("word decks", () => {
  it("every chapter has a deck built only from stored word meanings, with unique words", () => {
    for (const c of CHAPTERS) {
      const deck = wordDeck(c.chapter);
      expect(deck.length).toBeGreaterThan(20);
      const keys = deck.map((d) => d.iast.toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
      for (const card of deck.slice(0, 50)) {
        const [ref, idx] = card.id.split("#");
        const w = getCuration(ref)!.wordMeanings[Number(idx)];
        expect(w.iast.trim()).toBe(card.iast);
        expect(w.en).toBe(card.en);
      }
    }
    expect(wordDeck(19)).toEqual([]);
  });
});

describe("study scheduling", () => {
  const deck = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("shows overdue reviews first, then new cards, and nothing when all are scheduled later", () => {
    const now = 1_000_000_000;
    const cards: Record<string, CardState> = { b: { box: 1, due: now - 5, seen: 1, correct: 0 }, a: { box: 2, due: now + 9e6, seen: 1, correct: 1 } };
    expect(pickNext(deck, cards, now)?.id).toBe("b");
    expect(pickNext(deck, { ...cards, b: nextCard(cards.b, true, now) }, now)?.id).toBe("c");
    const all = Object.fromEntries(deck.map((d) => [d.id, nextCard(undefined, true, now)]));
    expect(pickNext(deck, all, now)).toBeNull();
    expect(deckStats(deck, cards, now)).toEqual({ total: 3, due: 1, fresh: 1, learning: 2, known: 0 });
  });
});

describe("maskLine", () => {
  const line = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।";
  it("keeps the text at level 0 and always keeps punctuation", () => {
    expect(maskLine(line, 0)).toBe(line);
    for (const l of [1, 2, 3] as const) expect(maskLine(line, l).endsWith("।")).toBe(true);
  });
  it("level 1 hides every second word; level 2 keeps whole first letters; level 3 hides all words", () => {
    const l1 = maskLine(line, 1).split(" ");
    expect(l1[0]).toBe("कर्मण्येवाधिकारस्ते");
    expect(l1[1]).toMatch(/^·+$/);
    expect(l1[2]).toBe("फलेषु");
    const l2 = maskLine(line, 2).split(" ");
    expect(l2[0].startsWith("क")).toBe(true);
    expect(l2[1].startsWith("मा")).toBe(true); // vowel sign stays with its consonant
    expect(maskLine(line, 3)).not.toMatch(/[क-ह]/);
    for (const l of [2, 3] as const) expect(maskLine("मा फलेषु कदाचन।", l).endsWith("·।")).toBe(true);
    expect(maskLine("dharmakṣetre kurukṣetre", 2)).toMatch(/^d·+ k·+$/);
  });
});
