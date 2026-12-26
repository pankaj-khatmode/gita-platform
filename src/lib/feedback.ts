import { z } from "zod";
import { getVerseByRef } from "@/lib/content/data";

export const FEEDBACK_KINDS = ["translation", "word_meaning", "sanskrit", "audio", "explanation", "site", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_LABEL: Record<FeedbackKind, { en: string; mr: string }> = {
  translation: { en: "Translation", mr: "अनुवाद" },
  word_meaning: { en: "Word meaning", mr: "शब्दार्थ" },
  sanskrit: { en: "Sanskrit text or transliteration", mr: "संस्कृत पाठ / लिप्यंतर" },
  audio: { en: "Audio", mr: "ध्वनी" },
  explanation: { en: "Explanation or bhāvārtha", mr: "स्पष्टीकरण / भावार्थ" },
  site: { en: "Website problem", mr: "संकेतस्थळातील अडचण" },
  other: { en: "Something else", mr: "इतर" },
};
export const FEEDBACK_STATUS = ["new", "in_progress", "resolved", "dismissed"] as const;

const optionalRef = z
  .string().trim().optional().default("")
  .refine((r) => r === "" || (/^\d{1,2}\.\d{1,2}$/.test(r) && Boolean(getVerseByRef(r))), "Unknown verse reference");

export const feedbackInput = z.object({
  kind: z.enum(FEEDBACK_KINDS, { message: "Choose what the report is about" }),
  ref: optionalRef,
  message: z.string().trim().min(5, "Please describe the problem in a few words").max(2000, "Please keep it under 2000 characters"),
  contact: z.string().trim().max(200).optional().default(""),
  page: z.string().trim().max(300).optional().default(""),
});
export type FeedbackInput = z.infer<typeof feedbackInput>;

export const triageInput = z.object({
  id: z.uuid(),
  status: z.enum(FEEDBACK_STATUS),
  admin_note: z.string().trim().max(2000).optional().default(""),
});

export type FeedbackState = { ok: boolean; message: string } | null;
