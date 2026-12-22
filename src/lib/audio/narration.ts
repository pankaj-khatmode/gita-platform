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
  if (lang === "en") t = speakableIast(t);
  return t;
}

const IAST_MAP: Record<string, string> = {
  ā: "a", ī: "i", ū: "u", ṛ: "ri", ṝ: "ri", ḷ: "li", ṅ: "n", ñ: "n", ṭ: "t", ḍ: "d", ṇ: "n", ś: "sh", ṣ: "sh", ṃ: "m", ḥ: "h",
  Ā: "A", Ī: "I", Ū: "U", Ṛ: "Ri", Ṭ: "T", Ḍ: "D", Ṇ: "N", Ś: "Sh", Ṣ: "Sh",
};
const IAST_CHARS = new RegExp(`[${Object.keys(IAST_MAP).join("")}]`);

/**
 * For the English voice only: spells IAST names the way an Indian English reader says them
 * (Dhṛtarāṣṭra → Dhritarashtra, Śaibya → Shaibya, Cekitāna → Chekitana). Displayed text is unchanged.
 * Only words that contain an IAST diacritic are touched, so ordinary English words keep their spelling.
 */
export function speakableIast(text: string): string {
  return text.replace(/[\p{L}\p{M}]+/gu, (w) => {
    const nfc = w.normalize("NFC");
    if (!IAST_CHARS.test(nfc)) return w;
    return [...nfc.replace(/c(?!h)/g, "ch").replace(/C(?!h)/g, "Ch")].map((ch) => IAST_MAP[ch] ?? ch).join("");
  });
}

/** Identifies a recording: same text + voice + model + settings ⇒ same audio, so it is never generated twice. */
export function narrationHash(parts: { text: string; provider: string; voiceId: string; modelId: string; settings: unknown }): string {
  return createHash("sha256").update(JSON.stringify([parts.text, parts.provider, parts.voiceId, parts.modelId, parts.settings])).digest("hex").slice(0, 32);
}
