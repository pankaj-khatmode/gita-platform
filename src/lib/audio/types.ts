/**
 * Provider-neutral types for AI narration. The player and the database only ever see these, so a provider can be
 * replaced (or a second one added) by writing one adapter in src/lib/audio/providers/.
 */
export type NarrationLang = "mr" | "en";

/** What is spoken. Sanskrit is deliberately absent: Sanskrit audio must be a human recording. */
export type NarrationKind = "marathi" | "english" | "marathi_bhavarth" | "english_explanation";
export const NARRATION_KINDS: NarrationKind[] = ["marathi", "english", "marathi_bhavarth", "english_explanation"];
export const KIND_LANG: Record<NarrationKind, NarrationLang> = {
  marathi: "mr", marathi_bhavarth: "mr", english: "en", english_explanation: "en",
};
export const KIND_LABEL: Record<NarrationKind, string> = {
  marathi: "Marathi translation", marathi_bhavarth: "Marathi bhāvārtha", english: "English translation", english_explanation: "English explanation",
};

export type VoiceInfo = {
  provider: string;
  voiceId: string;
  name: string;
  /** "account" = already usable; "library" = shared voice that must be added to the account first. */
  source: "account" | "library";
  /** Needed to add a library voice to the account. */
  ownerId?: string;
  gender?: string;
  age?: string;
  accent?: string;
  language?: string;
  description?: string;
  previewUrl?: string;
  category?: string;
  /** Languages the provider says the voice has been verified for (e.g. ["mr", "hi"]). */
  verifiedLanguages: string[];
};

export type ModelInfo = { modelId: string; name: string; languages: string[]; canTts: boolean };

export type VoiceSettings = {
  stability: number; // 0–1: higher = steadier, less expressive
  similarityBoost: number; // 0–1
  style: number; // 0–1: keep low for calm narration
  speed: number; // 0.7–1.2
  speakerBoost: boolean;
};
export const DEFAULT_SETTINGS: VoiceSettings = { stability: 0.6, similarityBoost: 0.8, style: 0.15, speed: 0.92, speakerBoost: true };

export type SynthesisRequest = {
  text: string;
  voiceId: string;
  modelId: string;
  lang: NarrationLang;
  settings: VoiceSettings;
};
export type SynthesisResult = { audio: Uint8Array; mime: string; ext: string; characters: number; requestId?: string };

export type VoiceSearch = { source: "account" | "library"; lang?: NarrationLang; gender?: "male" | "female"; search?: string };

export interface TtsProvider {
  id: string;
  label: string;
  /** Whether the server has a key for this provider. Never exposes the key. */
  configured(): boolean;
  listVoices(q: VoiceSearch): Promise<VoiceInfo[]>;
  listModels(): Promise<ModelInfo[]>;
  /** Copies a shared library voice into the account; returns the voice id to use for synthesis. */
  addLibraryVoice?(v: { ownerId: string; voiceId: string; name: string }): Promise<string>;
  synthesize(req: SynthesisRequest): Promise<SynthesisResult>;
}

/** An error with a message that is safe to show an administrator (no keys, no raw payloads). */
export class ProviderError extends Error {
  constructor(message: string, public status?: number, public retryable = false) { super(message); }
}
