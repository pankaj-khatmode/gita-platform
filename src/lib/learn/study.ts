/** Client-safe study helpers (no content imports). */
import type { CardState } from "@/lib/user-store";

export type DeckStats = { total: number; due: number; fresh: number; learning: number; known: number };

/** Box 4+ (next review in ≥ 8 days) counts as "known". */
export function deckStats(deck: { id: string }[], cards: Record<string, CardState>, now: number): DeckStats {
  const s: DeckStats = { total: deck.length, due: 0, fresh: 0, learning: 0, known: 0 };
  for (const c of deck) {
    const st = cards[c.id];
    if (!st) { s.fresh++; continue; }
    if (st.due <= now) s.due++;
    if (st.box >= 4) s.known++; else s.learning++;
  }
  return s;
}

/** Next card to study: overdue reviews first (oldest due first), then new cards in reading order. */
export function pickNext<T extends { id: string }>(deck: T[], cards: Record<string, CardState>, now: number, skip?: string): T | null {
  let best: T | null = null;
  let bestDue = Infinity;
  for (const c of deck) {
    const st = cards[c.id];
    if (st && st.due <= now && st.due < bestDue && c.id !== skip) { best = c; bestDue = st.due; }
  }
  if (best) return best;
  return deck.find((c) => !cards[c.id] && c.id !== skip) ?? null;
}

/**
 * Memorisation masks for a line of Sanskrit (Devanagari or IAST). Level 0 shows everything;
 * 1 hides every second word; 2 keeps only each word's first letter; 3 hides the whole line.
 * Punctuation (। ॥ and verse numbers) is always kept, so the reader can see the line's shape.
 */
export function maskLine(line: string, level: 0 | 1 | 2 | 3): string {
  if (level === 0) return line;
  let wi = 0;
  return line.split(/(\s+)/).map((tok) => {
    if (/^\s*$/.test(tok) || /^[।॥|\d०-९.]+$/.test(tok)) return tok;
    const [, word, tail] = tok.match(/^(.*?)([।॥|\d०-९.,;]*)$/) ?? [tok, tok, ""];
    const i = wi++;
    if (level === 1 && i % 2 === 0) return tok;
    const chars = Array.from(word.normalize("NFC"));
    const first = level === 2 ? firstAkshara(chars) : "";
    return first + "·".repeat(Math.max(1, Math.min(6, chars.length - first.length))) + tail;
  }).join("");
}

/** First letter including combining marks (so "क्" or "kṛ" is not split mid-character). */
function firstAkshara(chars: string[]): string {
  let out = chars[0] ?? "";
  for (let i = 1; i < chars.length; i++) {
    if (/[\u0900-\u0903\u093A-\u094F\u0951-\u0957\u0962\u0963\u0300-\u036f]/.test(chars[i])) out += chars[i];
    else break;
  }
  return out;
}
