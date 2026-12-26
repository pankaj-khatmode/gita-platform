export type Speaker = { sa: string; en: string; mr: string };
export type Lang = "en" | "mr";
export type ReviewStatus = "verified" | "draft_review_pending";

export type WordMeaning = { iast: string; en: string; mr: string };

export type VerseCuration = {
  edition: string;
  status: ReviewStatus;
  /** "editorial": original text by the platform's editors; "ai_draft": AI-assisted draft from the Sanskrit. */
  origin?: "editorial" | "ai_draft";
  translation: { en?: string; mr?: string };
  bhavarthMr?: string;
  explanationEn?: string;
  lesson?: { en?: string; mr?: string };
  wordMeanings: WordMeaning[];
};

export type AudioKind = "sanskrit" | "sanskrit_slow" | "marathi" | "english" | "marathi_bhavarth" | "english_explanation" | "chapter";
export type AudioTrack = {
  kind: AudioKind;
  ref: string; // "2.47" or "chapter:2"
  url: string;
  artist: string;
  license: string;
  durationSec?: number;
  /** "ai" = machine narration (always labelled in the player); default human. */
  origin?: "human" | "ai";
};

export type Verse = {
  chapter: number;
  verse: number;
  ref: string;
  speaker: Speaker;
  speakerTag: string | null;
  sanskrit: string[];
  iast: string[];
  source: { dataset: string; sourceRef: string };
  supplementary?: boolean;
  note?: string;
};

export type Chapter = {
  chapter: number;
  nameSanskrit: string;
  nameIast: string;
  verseCount: number;
  titleEnglish: string;
  titleMarathi: string;
  summaryEn: string;
  summaryMr: string;
  supplementary: Verse | null;
  verses: Verse[];
};

export type GuideVerse = { ref: string; check: string };

/** "Gita for Everyday Life": a real-life situation, checked verses, and original editorial reflection + practice. */
export type LifeSituation = {
  slug: string;
  icon?: string;
  titleEn: string;
  titleMr: string;
  promptEn: string;
  promptMr: string;
  verses: GuideVerse[];
  reflectionEn: string;
  reflectionMr: string;
  practiceEn: string;
  practiceMr: string;
};

export type Topic = {
  slug: string;
  titleEn: string;
  titleMr: string;
  descriptionEn: string;
  descriptionMr: string;
  keywords: string[];
  verses: { ref: string; check: string }[];
};
