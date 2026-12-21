/** Retrieval for the assistant: ONLY returns verses that exist in the verified content. */
import { TOPICS, getCuration, getVerseByRef } from "../content/data";
import type { Topic, Verse } from "../content/types";
import { fold, search } from "../search";

export type Candidate = { verse: Verse; reasons: string[]; score: number };

const STOP = new Set(["what","does","the","how","can","about","teach","teaches","gita","krishna","say","says","with","from","that","this","when","should","and","for","into","are","is","my","me","do","to","of","in","a","i","explain","explains","tell","meaning","mean","means","verse","verses","shloka","shlokas","please","give","chapter","which","where","there","their","they","them","have","will","would","your"]);

export function matchTopics(question: string): Topic[] {
  const q = fold(question);
  const raw = question.toLowerCase();
  return TOPICS.map((t) => {
    let s = 0;
    for (const k of t.keywords) {
      const isDeva = /[\u0900-\u097F]/.test(k);
      if (isDeva ? raw.includes(k) : q.includes(fold(k))) s += k.length > 4 ? 2 : 1;
    }
    if (q.includes(fold(t.titleEn))) s += 3;
    return { t, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map((x) => x.t);
}

export function retrieve(question: string, max = 8): Candidate[] {
  const out = new Map<string, Candidate>();
  const add = (v: Verse | undefined, reason: string, score: number) => {
    if (!v) return;
    const c = out.get(v.ref) ?? { verse: v, reasons: [], score: 0 };
    c.reasons.push(reason);
    c.score += score;
    out.set(v.ref, c);
  };
  // 1. explicit references like "2.47" or "BG 18:66"
  for (const m of question.matchAll(/\b(\d{1,2})\s*[.:]\s*(\d{1,2})\b/g)) add(getVerseByRef(`${Number(m[1])}.${Number(m[2])}`), "explicitly referenced", 100);
  // 2. topic keywords
  matchTopics(question).slice(0, 3).forEach((t, rank) =>
    t.verses.forEach((v, i) => add(getVerseByRef(v.ref), `topic: ${t.titleEn}`, 20 - rank * 5 - i)));
  // 3. lexical search over Sanskrit/IAST/curated text, term by term
  const terms = fold(question).split(" ").filter((t) => t.length >= 4 && !STOP.has(t));
  for (const term of terms.slice(0, 6)) for (const h of search(term, 5).hits) add(getVerseByRef(h.ref), `matches "${term}"`, h.score / 2);
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, max);
}

/** Text block given to the model: verified data only, clearly delimited. */
export function candidateContext(c: Candidate[]): string {
  return c.map(({ verse: v }) => {
    const cur = getCuration(v.ref);
    const lines = [
      `<verse ref="${v.ref}" speaker="${v.speaker.en}">`,
      `sanskrit: ${v.sanskrit.join(" ")}`,
      `iast: ${v.iast.join(" ")}`,
    ];
    const label = cur?.origin === "ai_draft" ? "AI-assisted draft, not yet reviewed" : "draft, under review";
    if (cur?.translation.en) lines.push(`platform_translation_en (${label}): ${cur.translation.en}`);
    if (cur?.translation.mr) lines.push(`platform_translation_mr (${label}): ${cur.translation.mr}`);
    lines.push("</verse>");
    return lines.join("\n");
  }).join("\n");
}
