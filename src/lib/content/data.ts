/** Pure content access (importable from tests). Server code should import "@/lib/content". */
import { CHAPTER_META } from "./chapter-meta";
import type { AudioTrack, Chapter, Topic, Verse, VerseCuration } from "./types";
import c01 from "../../../content/chapters/01.json";
import c02 from "../../../content/chapters/02.json";
import c03 from "../../../content/chapters/03.json";
import c04 from "../../../content/chapters/04.json";
import c05 from "../../../content/chapters/05.json";
import c06 from "../../../content/chapters/06.json";
import c07 from "../../../content/chapters/07.json";
import c08 from "../../../content/chapters/08.json";
import c09 from "../../../content/chapters/09.json";
import c10 from "../../../content/chapters/10.json";
import c11 from "../../../content/chapters/11.json";
import c12 from "../../../content/chapters/12.json";
import c13 from "../../../content/chapters/13.json";
import c14 from "../../../content/chapters/14.json";
import c15 from "../../../content/chapters/15.json";
import c16 from "../../../content/chapters/16.json";
import c17 from "../../../content/chapters/17.json";
import c18 from "../../../content/chapters/18.json";
import curatedJson from "../../../content/curated/verses.json";
import topicsJson from "../../../content/topics.json";
import audioJson from "../../../content/audio.json";
import editionsJson from "../../../content/editions.json";
import sourcesJson from "../../../content/sources.json";
import arnoldJson from "../../../content/translations/arnold-1885.json";
import d01 from "../../../content/drafts/01.json";
import d02 from "../../../content/drafts/02.json";
import d03 from "../../../content/drafts/03.json";
import d04 from "../../../content/drafts/04.json";
import d05 from "../../../content/drafts/05.json";
import d06 from "../../../content/drafts/06.json";
import d07 from "../../../content/drafts/07.json";
import d08 from "../../../content/drafts/08.json";
import d09 from "../../../content/drafts/09.json";
import d10 from "../../../content/drafts/10.json";
import d11 from "../../../content/drafts/11.json";
import d12 from "../../../content/drafts/12.json";
import d13 from "../../../content/drafts/13.json";
import d14 from "../../../content/drafts/14.json";
import d15 from "../../../content/drafts/15.json";
import d16 from "../../../content/drafts/16.json";
import d17 from "../../../content/drafts/17.json";
import d18 from "../../../content/drafts/18.json";


type RawChapter = Omit<Chapter, "titleEnglish" | "titleMarathi" | "summaryEn" | "summaryMr">;
const RAW = [c01, c02, c03, c04, c05, c06, c07, c08, c09, c10, c11, c12, c13, c14, c15, c16, c17, c18] as unknown as RawChapter[];

export const CHAPTERS: Chapter[] = RAW.map((raw, i) => {
  const m = CHAPTER_META[i];
  return { ...raw, titleEnglish: m.titleEnglish, titleMarathi: m.titleMarathi, summaryEn: m.summaryEn, summaryMr: m.summaryMr };
});

export const ALL_VERSES: Verse[] = CHAPTERS.flatMap((c) => c.verses);
const BY_REF = new Map(ALL_VERSES.map((v) => [v.ref, v]));

export const TOTAL_VERSES = ALL_VERSES.length;
export const TOPICS = (topicsJson as { topics: Topic[] }).topics;
export const AUDIO_TRACKS = (audioJson as { tracks: AudioTrack[] }).tracks;
export const EDITIONS = editionsJson;
export const SOURCES = sourcesJson;

const curated = curatedJson as {
  edition: string;
  status: VerseCuration["status"];
  verses: Record<string, Omit<VerseCuration, "edition" | "status">>;
};

export function getChapter(n: number): Chapter | undefined {
  return Number.isInteger(n) ? CHAPTERS[n - 1] : undefined;
}

export function getVerse(chapter: number, verse: number): Verse | undefined {
  return BY_REF.get(`${chapter}.${verse}`);
}

export function getVerseByRef(ref: string): Verse | undefined {
  return BY_REF.get(ref.trim());
}

export function parseRef(input: string): { chapter: number; verse?: number } | null {
  const m = input.trim().match(/^(?:bg\s*)?(\d{1,2})(?:\s*[.:,/ ]\s*(\d{1,2}))?$/i);
  if (!m) return null;
  const chapter = Number(m[1]);
  if (chapter < 1 || chapter > 18) return null;
  if (m[2] === undefined) return { chapter };
  const verse = Number(m[2]);
  if (!getVerse(chapter, verse)) return null;
  return { chapter, verse };
}

/**
 * AI-assisted drafts (content/drafts/NN.json): English + Marathi translation and word-by-word meanings written
 * from the Sanskrit for every verse. Labelled as such on the site; awaiting scholarly review.
 * Word entries are [iast, english, marathi].
 */
type DraftFile = { chapter: number; verses: Record<string, { en: string; mr: string; w: [string, string, string][] }> };
const DRAFTS = [d01, d02, d03, d04, d05, d06, d07, d08, d09, d10, d11, d12, d13, d14, d15, d16, d17, d18] as unknown as DraftFile[];
export const AI_DRAFT_EDITION = "ai-draft";

export function getAiDraft(ref: string): VerseCuration | undefined {
  const [c, v] = ref.split(".");
  const d = DRAFTS[Number(c) - 1]?.verses[v];
  if (!d) return undefined;
  return {
    edition: AI_DRAFT_EDITION, status: "draft_review_pending", origin: "ai_draft",
    translation: { en: d.en, mr: d.mr },
    wordMeanings: d.w.map(([iast, en, mr]) => ({ iast, en, mr })),
  };
}

/** Editorial study notes first; otherwise the AI-assisted draft. */
export function getCuration(ref: string): VerseCuration | undefined {
  const c = curated.verses[ref];
  return c ? { edition: curated.edition, status: curated.status, origin: "editorial", ...c } : getAiDraft(ref);
}

export const AI_DRAFT_REFS = DRAFTS.flatMap((d) => Object.keys(d.verses).map((v) => `${d.chapter}.${v}`));

export const CURATED_REFS = Object.keys(curated.verses);

export function getAudio(ref: string): AudioTrack[] {
  return AUDIO_TRACKS.filter((t) => t.ref === ref);
}

/** Global index (0..699) ↔ verse, for prev/next across chapter boundaries. */
export function verseIndex(ref: string): number {
  return ALL_VERSES.findIndex((v) => v.ref === ref);
}

export function neighbours(ref: string): { prev?: Verse; next?: Verse } {
  const i = verseIndex(ref);
  return { prev: i > 0 ? ALL_VERSES[i - 1] : undefined, next: i >= 0 && i < ALL_VERSES.length - 1 ? ALL_VERSES[i + 1] : undefined };
}

export function getTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function topicsForVerse(ref: string): Topic[] {
  return TOPICS.filter((t) => t.verses.some((v) => v.ref === ref));
}

export const verseUrl = (v: { chapter: number; verse: number }) => `/chapters/${v.chapter}/${v.verse}`;

/** Complete public-domain chapter-level translation (Arnold 1885). Never attached to a single verse. */
export type ChapterTranslation = {
  chapter: number; title: string; colophon: string[];
  passages: { speaker: string | null; speakerNote?: string; lines: string[] }[];
  footnotes: Record<string, string>;
};
export const ARNOLD_EDITION = arnoldJson.edition;
export function getArnoldChapter(n: number): ChapterTranslation | undefined {
  return (arnoldJson.chapters as ChapterTranslation[]).find((c) => c.chapter === n);
}
