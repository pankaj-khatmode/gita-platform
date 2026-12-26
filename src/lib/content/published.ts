import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";
import type { AudioKind, AudioTrack, WordMeaning } from "./types";

/**
 * Content published through the admin dashboard (reviewed rows in Supabase).
 * Reads use the public anon key, so RLS guarantees only VERIFIED rows of PUBLISHED editions are returned.
 * Every function returns null/empty when Supabase is not configured or unreachable, so the site falls
 * back to the version-controlled content.
 */
function anon() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export type Attribution = { id: string; title: string; author: string; license: string; licenseStatus: string };
export type PublishedOverlay = {
  translation: { en?: string; mr?: string };
  bhavarthMr?: string;
  explanationEn?: string;
  lesson?: { en?: string; mr?: string };
  wordMeanings: WordMeaning[];
  audio: AudioTrack[];
  attributions: Attribution[];
};

type EditionRow = { id: string; title: string; author: string; lang: string; license: string; license_status: string };

export async function getPublishedOverlay(ref: string): Promise<PublishedOverlay | null> {
  "use cache";
  cacheTag(`verse-${ref}`, "published");
  cacheLife("hours");
  if (!supabaseConfigured()) return null;
  try {
    const db = anon();
    const [c, v] = ref.split(".").map(Number);
    const { data: verse } = await db.from("verses").select("id").eq("chapter", c).eq("verse", v).maybeSingle();
    if (!verse) return null;
    const [tr, wm, au] = await Promise.all([
      db.from("translations").select("kind, body, translation_editions(id, title, author, lang, license, license_status)").eq("verse_id", verse.id).eq("status", "verified"),
      db.from("word_meanings").select("position, word_iast, meaning_en, meaning_mr").eq("verse_id", verse.id).eq("status", "verified").order("position"),
      db.from("audio_files").select("kind, storage_path, artist, license, duration_sec").eq("verse_id", verse.id).eq("status", "verified"),
    ]);
    const out: PublishedOverlay = { translation: {}, wordMeanings: [], audio: [], attributions: [] };
    const seen = new Set<string>();
    for (const row of (tr.data ?? []) as unknown as { kind: string; body: string; translation_editions: EditionRow | null }[]) {
      const e = row.translation_editions;
      if (!e) continue;
      const lang = e.lang as "en" | "mr";
      if (row.kind === "translation") out.translation[lang] ??= row.body;
      else if (row.kind === "bhavartha" && lang === "mr") out.bhavarthMr ??= row.body;
      else if (row.kind === "explanation" && lang === "en") out.explanationEn ??= row.body;
      else if (row.kind === "lesson") (out.lesson ??= {})[lang] ??= row.body;
      if (!seen.has(e.id)) { seen.add(e.id); out.attributions.push({ id: e.id, title: e.title, author: e.author, license: e.license, licenseStatus: e.license_status }); }
    }
    out.wordMeanings = (wm.data ?? []).map((w) => ({ iast: w.word_iast, en: w.meaning_en ?? "", mr: w.meaning_mr ?? "" }));
    out.audio = (au.data ?? []).map((a) => ({
      kind: a.kind as AudioKind, ref, url: db.storage.from("audio").getPublicUrl(a.storage_path).data.publicUrl,
      artist: a.artist, license: a.license, durationSec: a.duration_sec ? Number(a.duration_sec) : undefined,
    }));
    return out;
  } catch {
    return null;
  }
}

/** Admin-chosen verse for a date (YYYY-MM-DD, IST), or null. */
export async function getDailyOverride(day: string): Promise<string | null> {
  "use cache";
  cacheTag("daily");
  cacheLife("hours");
  if (!supabaseConfigured()) return null;
  try {
    const { data } = await anon().from("daily_shlokas").select("verses(ref)").eq("day", day).maybeSingle();
    return (data as unknown as { verses: { ref: string } | null } | null)?.verses?.ref ?? null;
  } catch {
    return null;
  }
}

/** Reviewed chapter summaries (only when verified). */
export async function getChapterOverride(n: number): Promise<{ summaryEn?: string; summaryMr?: string } | null> {
  "use cache";
  cacheTag(`chapter-${n}`);
  cacheLife("hours");
  if (!supabaseConfigured()) return null;
  try {
    const { data } = await anon().from("chapters").select("summary_en, summary_mr, summary_status").eq("number", n).maybeSingle();
    if (!data || data.summary_status !== "verified") return null;
    return { summaryEn: data.summary_en ?? undefined, summaryMr: data.summary_mr ?? undefined };
  } catch {
    return null;
  }
}

export type PublishedQuiz = { id: number; title: string; level: string; chapter: number | null };
export async function getPublishedQuizzes(): Promise<PublishedQuiz[]> {
  "use cache";
  cacheTag("quizzes");
  cacheLife("hours");
  if (!supabaseConfigured()) return [];
  try {
    const { data } = await anon().from("quizzes").select("id, title, level, chapter").eq("is_published", true).order("id");
    return (data ?? []) as PublishedQuiz[];
  } catch {
    return [];
  }
}

/** Questions of a published quiz, in the shape the quiz player uses. RLS hides unpublished quizzes. */
export async function getPublishedQuizQuestions(id: number) {
  "use cache";
  cacheTag("quizzes");
  cacheLife("hours");
  if (!supabaseConfigured()) return null;
  try {
    const db = anon();
    const { data: quiz } = await db.from("quizzes").select("id, title").eq("id", id).eq("is_published", true).maybeSingle();
    if (!quiz) return null;
    const { data } = await db.from("quiz_questions").select("id, prompt, options, answer_index, explanation, verses(ref)").eq("quiz_id", id).order("id");
    const questions = ((data ?? []) as unknown as { id: number; prompt: { en: string; mr?: string }; options: string[]; answer_index: number; explanation: string | null; verses: { ref: string } | null }[])
      .map((q) => ({
        id: `db-${q.id}`, kind: "custom" as const, promptEn: q.prompt.en, promptMr: q.prompt.mr ?? "",
        options: q.options, answer: q.answer_index, explanationEn: q.explanation ?? "", ref: q.verses?.ref,
      }));
    return { title: quiz.title as string, questions };
  } catch {
    return null;
  }
}

/** Published topic / everyday-life guides from the admin dashboard (raw; validate with mergeGuides). */
export async function getPublishedGuides(kind: "life" | "topic"): Promise<{ slug: string; data: unknown }[]> {
  "use cache";
  cacheTag("guides");
  cacheLife("hours");
  if (!supabaseConfigured()) return [];
  try {
    const { data } = await anon().from("content_guides").select("slug, data").eq("kind", kind).eq("is_published", true);
    return (data ?? []) as { slug: string; data: unknown }[];
  } catch {
    return [];
  }
}

/** AI assistant settings saved by an administrator (raw JSON; parse with parseAiSettings). */
export async function getStoredAiSettings(): Promise<unknown> {
  "use cache";
  cacheTag("ai-settings");
  cacheLife("minutes");
  if (!supabaseConfigured()) return null;
  try {
    const { data } = await anon().from("app_settings").select("value").eq("key", "ai").maybeSingle();
    return (data as { value: unknown } | null)?.value ?? null;
  } catch {
    return null;
  }
}
