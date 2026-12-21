/**
 * Quiz questions are generated ONLY from verified structural data (chapter names,
 * verse counts, speaker tags, the Sanskrit text itself) and, for word meanings,
 * from curated entries — which are labelled as draft in the UI.
 */
import { ALL_VERSES, CHAPTERS, CURATED_REFS, TOPICS, getCuration, getVerseByRef } from "./content/data";

export type Level = "beginner" | "intermediate" | "advanced";
export type Question = {
  id: string;
  kind: "chapter_name" | "verse_count" | "identify_chapter" | "speaker" | "fill_blank" | "word_meaning" | "custom";
  promptEn: string;
  promptMr: string;
  display?: { sanskrit?: string[]; iast?: string[] };
  options: string[];
  answer: number;
  explanationEn: string;
  ref?: string;
  draftContent?: boolean;
};

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296;
}
const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length)];
function shuffle<T>(r: () => number, arr: T[]) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Build options = correct + distractors, shuffled; returns answer index. */
function options(r: () => number, correct: string, pool: string[], n = 4) {
  const distractors = shuffle(r, [...new Set(pool.filter((p) => p !== correct))]).slice(0, n - 1);
  const opts = shuffle(r, [correct, ...distractors]);
  return { options: opts, answer: opts.indexOf(correct) };
}

const chapterLabel = (n: number) => `${n}. ${CHAPTERS[n - 1].nameIast} — ${CHAPTERS[n - 1].titleEnglish}`;
const WELL_KNOWN = [...new Set([...CURATED_REFS, ...TOPICS.flatMap((t) => t.verses.map((v) => v.ref))])];

function chapterName(r: () => number, i: number): Question {
  const c = pick(r, CHAPTERS);
  const o = options(r, c.nameIast, CHAPTERS.map((x) => x.nameIast));
  return { id: `cn-${c.chapter}-${i}`, kind: "chapter_name", promptEn: `What is the name of Chapter ${c.chapter}?`, promptMr: `अध्याय ${c.chapter} चे नाव काय आहे?`, ...o,
    explanationEn: `Chapter ${c.chapter} is ${c.nameSanskrit} (${c.nameIast}), "${c.titleEnglish}".` };
}
function verseCount(r: () => number, i: number): Question {
  const c = pick(r, CHAPTERS);
  const o = options(r, String(c.verseCount), CHAPTERS.map((x) => String(x.verseCount)));
  return { id: `vc-${c.chapter}-${i}`, kind: "verse_count", promptEn: `How many verses does Chapter ${c.chapter} (${c.nameIast}) have?`, promptMr: `अध्याय ${c.chapter} मध्ये किती श्लोक आहेत?`, ...o,
    explanationEn: `Chapter ${c.chapter} has ${c.verseCount} verses in the 700-verse edition.` };
}
type Ctx = { pool: string[]; chapter?: number };
let CTX: Ctx = { pool: WELL_KNOWN };

function identifyChapter(r: () => number, i: number): Question {
  const v = getVerseByRef(pick(r, CTX.pool))!;
  const o = options(r, chapterLabel(v.chapter), CHAPTERS.map((c) => chapterLabel(c.chapter)));
  return { id: `ic-${v.ref}-${i}`, kind: "identify_chapter", ref: v.ref, promptEn: "Which chapter is this verse from?", promptMr: "हा श्लोक कोणत्या अध्यायातील आहे?",
    display: { sanskrit: v.sanskrit, iast: v.iast }, ...o, explanationEn: `This is verse ${v.ref}.` };
}
function speaker(r: () => number, i: number): Question {
  const tagged = ALL_VERSES.filter((v) => v.speakerTag && v.chapter >= 2 && (!CTX.chapter || v.chapter === CTX.chapter));
  if (!tagged.length) return fillBlank(r, i);
  const v = pick(r, tagged);
  const o = options(r, v.speaker.en, ["Śrī Bhagavān (Kṛṣṇa)", "Arjuna", "Sañjaya", "Dhṛtarāṣṭra"]);
  return { id: `sp-${v.ref}-${i}`, kind: "speaker", ref: v.ref, promptEn: "Who speaks this verse?", promptMr: "हा श्लोक कोण म्हणतो?",
    display: { sanskrit: v.sanskrit, iast: v.iast }, ...o,
    explanationEn: `Verse ${v.ref} opens with “${v.speakerTag}” — ${v.speaker.en} speaks.` };
}
function fillBlank(r: () => number, i: number): Question {
  const v = getVerseByRef(pick(r, CTX.pool))!;
  const lineIdx = Math.floor(r() * v.iast.length);
  const words = v.iast[lineIdx].replace(/\|+$/, "").split(" ").filter((w) => w.length >= 4);
  const target = pick(r, words.length ? words : v.iast[lineIdx].replace(/\|+$/, "").split(" "));
  const pool = ALL_VERSES.flatMap((x) => x.iast.join(" ").replace(/\|/g, "").split(" ")).filter((w) => w.length >= 4 && Math.abs(w.length - target.length) <= 3);
  const o = options(r, target, shuffle(r, pool).slice(0, 40));
  const iast = v.iast.map((l, k) => (k === lineIdx ? l.replace(target, "_____") : l));
  return { id: `fb-${v.ref}-${i}`, kind: "fill_blank", ref: v.ref, promptEn: `Fill in the blank (verse ${v.ref}).`, promptMr: `रिकामी जागा भरा (श्लोक ${v.ref}).`,
    display: { iast }, ...o, explanationEn: `The full line reads: ${v.iast[lineIdx]}` };
}
function wordMeaning(r: () => number, i: number): Question {
  const ref = pick(r, CURATED_REFS);
  const c = getCuration(ref)!;
  const w = pick(r, c.wordMeanings.filter((x) => x.iast.length > 3));
  const pool = CURATED_REFS.flatMap((x) => getCuration(x)!.wordMeanings.map((m) => m.en));
  const o = options(r, w.en, pool);
  return { id: `wm-${ref}-${w.iast}-${i}`, kind: "word_meaning", ref, draftContent: true, promptEn: `In verse ${ref}, what does “${w.iast}” mean?`, promptMr: `श्लोक ${ref} मध्ये “${w.iast}” याचा अर्थ काय?`,
    ...o, explanationEn: `${w.iast} — ${w.en} (मराठी: ${w.mr}).` };
}

function verseNumber(r: () => number, i: number): Question {
  const v = getVerseByRef(pick(r, CTX.pool))!;
  const ch = CHAPTERS[v.chapter - 1];
  const o = options(r, v.ref, ch.verses.map((x) => x.ref).filter((x) => Math.abs(Number(x.split(".")[1]) - v.verse) <= 8));
  return { id: `vn-${v.ref}-${i}`, kind: "identify_chapter", ref: v.ref, promptEn: "Which verse is this?", promptMr: "हा कोणता श्लोक आहे?",
    display: { sanskrit: v.sanskrit, iast: v.iast }, ...o, explanationEn: `This is verse ${v.ref}.` };
}

const CHAPTER_PLAN = [fillBlank, verseNumber, speaker, fillBlank, verseNumber];

const PLAN: Record<Level, ((r: () => number, i: number) => Question)[]> = {
  beginner: [chapterName, verseCount, chapterName, identifyChapter],
  intermediate: [identifyChapter, speaker, chapterName, wordMeaning],
  advanced: [fillBlank, wordMeaning, identifyChapter, speaker],
};

export function generateQuiz(level: Level, seed: number, count = 10, chapter?: number): Question[] {
  const r = rng(seed);
  CTX = chapter ? { pool: CHAPTERS[chapter - 1].verses.map((v) => v.ref), chapter } : { pool: WELL_KNOWN };
  const plan = chapter ? CHAPTER_PLAN : PLAN[level];
  const qs: Question[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (qs.length < count && guard++ < count * 20) {
    const gen = plan[qs.length % plan.length];
    const q = gen(r, qs.length);
    const key = q.kind + (q.ref ?? q.promptEn);
    if (seen.has(key) || q.options.length < 2 || q.answer < 0) continue;
    seen.add(key);
    qs.push(q);
  }
  return qs;
}
