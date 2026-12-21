/**
 * The exact text narrated for each verse and kind. Only text that exists on the site is spoken; if a verse has no
 * bhāvārtha/explanation, there is nothing to narrate and nothing is generated.
 */
import { createHash } from "node:crypto";
import { getCuration } from "@/lib/content/data";
import { KIND_LANG, type NarrationKind } from "./types";

export function narrationText(ref: string, kind: NarrationKind): string | undefined {
  const c = getCuration(ref);
  if (!c) return undefined;
  const raw = { marathi: c.translation.mr, english: c.translation.en, marathi_bhavarth: c.bhavarthMr, english_explanation: c.explanationEn }[kind];
  return raw ? cleanForSpeech(raw, KIND_LANG[kind]) : undefined;
}

/** Removes markup and verse markers that would otherwise be read aloud. */
export function cleanForSpeech(text: string, lang: "mr" | "en"): string {
  let t = text.replace(/\*\*?|__|`|#+\s/g, "").replace(/\[(\d+)\]/g, "").replace(/[॥]+[^॥]*[॥]+/g, "").replace(/\s+/g, " ").trim();
  if (lang === "mr") t = t.replace(/\s*।\s*/g, ". ");
  return t;
}

/** Identifies a recording: same text + voice + model + settings ⇒ same audio, so it is never generated twice. */
export function narrationHash(parts: { text: string; provider: string; voiceId: string; modelId: string; settings: unknown }): string {
  return createHash("sha256").update(JSON.stringify([parts.text, parts.provider, parts.voiceId, parts.modelId, parts.settings])).digest("hex").slice(0, 32);
}
