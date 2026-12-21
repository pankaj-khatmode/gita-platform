import { z } from "zod";
import { DEFAULT_SETTINGS, NARRATION_KINDS, type VoiceSettings } from "./types";

const unit = z.coerce.number().min(0).max(1);
export const settingsInput = z.object({
  stability: unit.default(DEFAULT_SETTINGS.stability),
  similarityBoost: unit.default(DEFAULT_SETTINGS.similarityBoost),
  style: unit.default(DEFAULT_SETTINGS.style),
  speed: z.coerce.number().min(0.7).max(1.2).default(DEFAULT_SETTINGS.speed),
  speakerBoost: z.union([z.boolean(), z.literal("on"), z.literal("")]).transform((v) => v === true || v === "on").default(DEFAULT_SETTINGS.speakerBoost),
});

const id = z.string().trim().min(1).max(120).regex(/^[\w-]+$/, "Unexpected identifier");
export const candidateInput = z.object({
  provider: id,
  lang: z.enum(["mr", "en"]),
  voice_id: id,
  voice_name: z.string().trim().min(1).max(120),
  library_owner_id: z.string().trim().max(120).regex(/^[\w-]*$/).optional().transform((v) => v || null),
  model_id: id,
});

export const sampleInput = z.object({
  profile_id: z.coerce.number().int().positive(),
  ref: z.string().regex(/^\d{1,2}\.\d{1,2}$/).default("2.47"),
  kind: z.enum(NARRATION_KINDS as [string, ...string[]]),
});

export const decisionInput = z.object({
  profile_id: z.coerce.number().int().positive(),
  decision: z.enum(["approved", "rejected", "candidate"]),
  commercial_rights: z.literal("on").optional(),
  replace_approved: z.literal("on").optional(),
  notes: z.string().trim().max(1000).optional(),
});

export function normalizeSettings(raw: unknown): VoiceSettings {
  const r = settingsInput.safeParse(raw ?? {});
  return r.success ? r.data : DEFAULT_SETTINGS;
}
