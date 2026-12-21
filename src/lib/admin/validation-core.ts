/** Client-safe validation helpers (no content imports). */
import { fold } from "@/lib/fold";

const DEVANAGARI = /[\u0900-\u097F]/;
const LATIN = /[A-Za-z]/;

export const AUDIO_KINDS = ["sanskrit", "sanskrit_slow", "marathi", "english", "marathi_bhavarth", "english_explanation", "chapter"] as const;

/** Checks the text is in the script expected for the edition's language. */
export function scriptIssue(body: string, lang: string): string | null {
  if (lang === "mr" && !DEVANAGARI.test(body)) return "Marathi text must be written in Devanagari.";
  if (lang === "en" && !LATIN.test(body)) return "English text must contain Latin letters.";
  return null;
}

const letters = (s: string) => fold(s.replace(/ṃ/g, "n")).replace(/[^a-z]/g, "");

/**
 * Whether a dictionary-form word (or space/hyphen-separated compound) occurs in the verse despite sandhi:
 * each part is compared without its ending (visarga/m and a final vowel change in sandhi), and without an
 * initial vowel when that vowel merged with the previous word or was elided (avagraha). Very short particles are skipped.
 */
export function appearsIn(word: string, haystack: string): boolean {
  return word.split(/[\s-]+/).filter(Boolean).every((part) => {
    let stem = letters(part).replace(/[hmn]$/, "").replace(/[aeiou]$/, "").replace(/[tdkgpb]$/, "");
    if (stem.length < 3) return true;
    // ś after t/d becomes ch in sandhi (tat + śreyaḥ → tacchreyaḥ); fold() reduces ch to c.
    const forms = [stem, stem.replace(/^s/, "c")];
    if (forms.some((f) => haystack.includes(f))) return true;
    stem = stem.replace(/^[aeiou]/, "");
    return stem.length < 3 || haystack.includes(stem);
  });
}

export type WordRow = { iast: string; en: string; mr: string };
/**
 * Word meanings are entered one per line as:  iast word | English meaning | मराठी अर्थ
 * Errors block saving; warnings (e.g. a word not found in the verse, often due to sandhi) are shown for review.
 */
export function parseWordMeaningsFor(text: string, verseIast: string[] | undefined): { rows: WordRow[]; errors: string[]; warnings: string[] } {
  const rows: WordRow[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const haystack = verseIast ? letters(verseIast.join(" ")) : "";
  text.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length !== 3) { errors.push(`Line ${i + 1}: expected "word | English | मराठी"`); return; }
    const [iast, en, mr] = parts;
    if (!iast) errors.push(`Line ${i + 1}: the Sanskrit word is empty`);
    if (!en && !mr) errors.push(`Line ${i + 1}: give at least one meaning`);
    if (mr && !DEVANAGARI.test(mr)) errors.push(`Line ${i + 1}: the Marathi meaning must be in Devanagari`);
    if (DEVANAGARI.test(iast)) errors.push(`Line ${i + 1}: write the word in IAST transliteration`);
    if (haystack && !appearsIn(iast, haystack)) warnings.push(`Line ${i + 1}: "${iast}" does not appear in the verse's IAST (check spelling or sandhi)`);
    rows.push({ iast, en, mr });
  });
  if (rows.length > 80) errors.push("At most 80 words per verse.");
  return { rows, errors, warnings };
}

export const AUDIO_MAX_BYTES = 25 * 1024 * 1024;
export const AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/ogg", "audio/opus", "audio/wav", "audio/x-wav", "audio/webm"];
export function audioFileIssue(file: { type: string; size: number }): string | null {
  if (!AUDIO_TYPES.includes(file.type)) return `Unsupported file type ${file.type || "(unknown)"}. Use MP3, M4A, OGG, OPUS, WAV or WEBM.`;
  if (file.size > AUDIO_MAX_BYTES) return "File is larger than 25 MB.";
  if (file.size === 0) return "File is empty.";
  return null;
}
