import { z } from "zod";

/**
 * Admin-configurable AI assistant settings (stored in app_settings, key "ai").
 * The model list is an allow-list: an admin can only pick one of these IDs.
 * `fallbacks` = whether the server-side refusal fallback ("default" routing) is available for that model.
 */
export const AI_MODELS = [
  { id: "claude-opus-5-5", label: "Claude Opus 5.5 — high quality ($4 / $20 per million tokens)", fallbacks: true },
  { id: "claude-opus-5-6", label: "Claude Opus 5.6 — newest Opus ($4 / $20 per million tokens)", fallbacks: true },
  { id: "claude-sonnet-5-6", label: "Claude Sonnet 5.6 — balanced ($2 / $10 per million tokens)", fallbacks: true },
  { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 — lowest cost ($0.10 / $0.50 per million tokens)", fallbacks: false },
] as const;
export type AiModelId = (typeof AI_MODELS)[number]["id"];
const MODEL_IDS = AI_MODELS.map((m) => m.id) as [AiModelId, ...AiModelId[]];

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  model: z.enum(MODEL_IDS),
  effort: z.enum(["low", "medium", "high"]),
  length: z.enum(["short", "standard", "detailed"]),
  maxTokens: z.number().int().min(2000).max(16000),
  /** Maximum AI answers per UTC day across the whole site; 0 = no daily cap. */
  dailyLimit: z.number().int().min(0).max(100000),
  /** Maximum questions per visitor (IP) per hour. */
  perVisitorHourly: z.number().int().min(1).max(500),
});
export type AiSettings = z.infer<typeof aiSettingsSchema>;

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: true,
  model: "claude-opus-5-5",
  effort: "low",
  length: "standard",
  maxTokens: 16000,
  dailyLimit: 0,
  perVisitorHourly: 20,
};

/** Merge stored JSON over defaults; anything invalid falls back to the default value for that field. */
export function parseAiSettings(raw: unknown): AiSettings {
  const out: AiSettings = { ...DEFAULT_AI_SETTINGS };
  if (!raw || typeof raw !== "object") return out;
  const shape = aiSettingsSchema.shape;
  for (const k of Object.keys(shape) as (keyof AiSettings)[]) {
    const r = shape[k].safeParse((raw as Record<string, unknown>)[k]);
    if (r.success) (out as Record<string, unknown>)[k] = r.data;
  }
  return out;
}

export function modelInfo(id: string) {
  return AI_MODELS.find((m) => m.id === id) ?? AI_MODELS[0];
}

export const LENGTH_INSTRUCTION: Record<AiSettings["length"], string> = {
  short: "Keep every field brief: one or two sentences each.",
  standard: "Keep the whole answer concise.",
  detailed: "You may explain more fully, but stay focused on the cited verses.",
};
