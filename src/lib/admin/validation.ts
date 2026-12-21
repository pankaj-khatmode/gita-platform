/** Validation for everything editors submit. Pure (no server imports) so it is unit-tested and usable for live previews. */
import { z } from "zod";
import { getChapter, getVerseByRef } from "@/lib/content/data";
import { AUDIO_KINDS, parseWordMeaningsFor } from "./validation-core";
export * from "./validation-core";

/** Any verse in the database, including the supplementary 13.0. */
export function findVerse(ref: string) {
  return ref === "13.0" ? getChapter(13)?.supplementary ?? undefined : getVerseByRef(ref);
}

export const verseRef = z.string().trim().refine((r) => /^\d{1,2}\.\d{1,2}$/.test(r) && Boolean(findVerse(r)), "Unknown verse reference (use chapter.verse, e.g. 2.47)");

export const KINDS = ["translation", "bhavartha", "explanation", "lesson"] as const;
export const REVIEW = ["verified", "rejected", "draft_review_pending"] as const;
export const ROLES = ["admin", "editor", "reviewer"] as const;
export const LICENSE_STATUS = ["public_domain", "licensed", "original", "unverified"] as const;

export const translationInput = z.object({
  ref: verseRef,
  edition_id: z.string().trim().min(1, "Choose an edition"),
  kind: z.enum(KINDS),
  body: z.string().trim().min(1, "Text is empty").max(20000, "Text is too long (max 20,000 characters)"),
});

export function parseWordMeanings(text: string, ref: string) {
  return parseWordMeaningsFor(text, findVerse(ref)?.iast);
}

export const audioInput = z.object({
  ref: z.string().trim().optional().default(""),
  chapter: z.coerce.number().int().min(1).max(18).optional(),
  kind: z.enum(AUDIO_KINDS),
  artist: z.string().trim().min(2, "Name the reciter / narrator"),
  license: z.string().trim().min(3, "State the licence or permission for this recording"),
  storage_path: z.string().regex(/^(verses\/\d{1,2}\.\d{1,2}|chapters\/\d{1,2})\/[a-z_]+-\d+\.(mp3|m4a|ogg|opus|wav|webm)$/, "Unexpected storage path"),
  duration_sec: z.coerce.number().positive().max(36000).optional(),
  rights_confirmed: z.literal("yes", { error: "Confirm that you own this recording or have written permission to publish it" }),
}).superRefine((v, ctx) => {
  if (v.kind === "chapter") {
    if (!v.chapter) ctx.addIssue({ code: "custom", message: "Chapter audio needs a chapter number" });
  } else if (!verseRef.safeParse(v.ref).success) ctx.addIssue({ code: "custom", message: "Verse audio needs a valid verse reference" });
});

export const dayInput = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Invalid date"),
  ref: verseRef,
});

export const editionInput = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]{3,40}$/, "Use 3–40 lowercase letters, digits or hyphens"),
  title: z.string().trim().min(2).max(200),
  author: z.string().trim().min(2).max(200),
  lang: z.enum(["en", "mr"]),
  license: z.string().trim().min(3, "Describe the licence / permission").max(500),
  license_status: z.enum(LICENSE_STATUS),
  source_url: z.union([z.literal(""), z.url()]).optional(),
});

export const quizInput = z.object({
  title: z.string().trim().min(3).max(200),
  level: z.enum(["beginner", "intermediate", "advanced"]),
  chapter: z.union([z.literal(""), z.coerce.number().int().min(1).max(18)]).optional(),
});

export const questionInput = z.object({
  quiz_id: z.coerce.number().int().positive(),
  prompt_en: z.string().trim().min(5).max(500),
  prompt_mr: z.string().trim().max(500).optional().default(""),
  options: z.array(z.string().trim().min(1).max(300)).min(2, "At least two options").max(6),
  answer_index: z.coerce.number().int().min(0),
  explanation: z.string().trim().max(1000).optional().default(""),
  ref: z.union([z.literal(""), verseRef]).optional().default(""),
}).refine((q) => q.answer_index < q.options.length, "The correct answer must be one of the options")
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, "Options must be different");

export const roleInput = z.object({ email: z.email(), role: z.enum(ROLES) });

/** First validation message, for display. */
export function firstIssue(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Invalid input";
}
