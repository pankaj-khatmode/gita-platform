import { ALL_VERSES, CHAPTERS, TOPICS, getCuration, getVerse, parseRef } from "./content/data";
import type { Topic, Verse } from "./content/types";

/** Loose Latin folding so "karmanye", "karmaṇye" and "Karmanye" match; also folds common ITRANS-ish spellings. */
export function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[|'’`~.,;:!?"()\-–—]/g, " ")
    .replace(/sh/g, "s")
    .replace(/ch/g, "c")
    .replace(/w/g, "v")
    .replace(/aa/g, "a")
    .replace(/ee/g, "i")
    .replace(/oo/g, "u")
    .replace(/ri/g, "r")
    .replace(/\s+/g, " ")
    .trim();
}

const nospace = (s: string) => s.replace(/\s+/g, "");
const devaClean = (s: string) => s.replace(/[।॥\s]/g, "");
const isDeva = (s: string) => /[\u0900-\u097F]/.test(s);

type Indexed = { verse: Verse; sa: string; lat: string; latNs: string; mr: string; en: string };
let INDEX: Indexed[] | null = null;
function index(): Indexed[] {
  if (!INDEX) {
    INDEX = ALL_VERSES.map((v) => {
      const c = getCuration(v.ref);
      const en = [c?.translation.en, c?.explanationEn, c?.wordMeanings.map((w) => w.en).join(" ")].filter(Boolean).join(" ");
      const mr = [c?.translation.mr, c?.bhavarthMr, c?.wordMeanings.map((w) => w.mr).join(" ")].filter(Boolean).join(" ");
      const lat = fold(v.iast.join(" ") + " " + (c?.wordMeanings.map((w) => w.iast).join(" ") ?? ""));
      return { verse: v, sa: devaClean(v.sanskrit.join("")), lat, latNs: nospace(lat), mr, en: fold(en) };
    });
  }
  return INDEX;
}

export type SearchHit = { ref: string; chapter: number; verse: number; score: number; matched: string[] };
export type SearchResult = {
  query: string;
  direct?: { chapter: number; verse?: number };
  topics: Topic[];
  chapters: number[];
  hits: SearchHit[];
};

export function search(rawQuery: string, limit = 50): SearchResult {
  const query = rawQuery.trim().slice(0, 200);
  const res: SearchResult = { query, topics: [], chapters: [], hits: [] };
  if (!query) return res;

  const ref = parseRef(query.replace(/^(chapter|adhyaya|अध्याय)\s*/i, ""));
  if (ref) res.direct = ref;

  const q = fold(query);
  const terms = q.split(" ").filter((t) => t.length >= 2);

  res.topics = TOPICS.filter((t) => {
    const hay = fold(`${t.titleEn} ${t.slug} ${t.keywords.join(" ")}`);
    return terms.some((term) => hay.includes(term)) || t.titleMr.includes(query) || t.keywords.some((k) => query.includes(k));
  });

  res.chapters = CHAPTERS.filter((c) => {
    const hay = fold(`${c.nameIast} ${c.titleEnglish}`);
    return (q.length >= 3 && hay.includes(q)) || c.nameSanskrit.includes(query) || c.titleMarathi.includes(query);
  }).map((c) => c.chapter);

  const deva = isDeva(query);
  const devaQ = devaClean(query);
  const devaTerms = query.split(/\s+/).map(devaClean).filter((t) => t.length >= 2);
  const qNs = nospace(q);

  for (const item of index()) {
    let score = 0;
    const matched: string[] = [];
    if (deva) {
      if (devaQ.length >= 2 && item.sa.includes(devaQ)) { score += 10; matched.push("sanskrit"); }
      else if (devaTerms.length && devaTerms.every((t) => item.sa.includes(t))) { score += 6; matched.push("sanskrit"); }
      if (item.mr && devaTerms.length && devaTerms.every((t) => item.mr.includes(t))) { score += 5; matched.push("marathi"); }
    } else if (q.length >= 2) {
      if (qNs.length >= 3 && item.latNs.includes(qNs)) { score += 10; matched.push("transliteration"); }
      if (item.en && terms.length && terms.every((t) => item.en.includes(t))) { score += 6; matched.push("english"); }
      else if (item.en && terms.some((t) => t.length >= 4 && item.en.includes(t))) { score += 2; matched.push("english"); }
    }
    for (const t of res.topics) if (t.verses.some((v) => v.ref === item.verse.ref)) { score += 3; matched.push(`topic:${t.slug}`); }
    if (score > 0) res.hits.push({ ref: item.verse.ref, chapter: item.verse.chapter, verse: item.verse.verse, score, matched });
  }
  if (res.direct?.verse && getVerse(res.direct.chapter, res.direct.verse)) {
    res.hits.unshift({ ref: `${res.direct.chapter}.${res.direct.verse}`, chapter: res.direct.chapter, verse: res.direct.verse, score: 100, matched: ["reference"] });
  }
  const seen = new Set<string>();
  res.hits = res.hits
    .sort((a, b) => b.score - a.score || a.chapter - b.chapter || a.verse - b.verse)
    .filter((h) => (seen.has(h.ref) ? false : (seen.add(h.ref), true)))
    .slice(0, limit);
  return res;
}
