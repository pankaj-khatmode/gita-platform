import "server-only";
import type { TtsProvider } from "../types";
import { azureSpeech } from "./azure";
import { elevenLabs } from "./elevenlabs";

/**
 * Registered narration providers. To add one (e.g. Azure Neural TTS), write an adapter implementing TtsProvider
 * and add it here; the admin dashboard, generation code and player need no changes.
 */
const FACTORIES: Record<string, () => TtsProvider> = {
  elevenlabs: () => elevenLabs(),
  azure: () => azureSpeech(),
};

export const PROVIDER_IDS = Object.keys(FACTORIES);

export function getProvider(id: string): TtsProvider {
  const f = FACTORIES[id];
  if (!f) throw new Error(`Unknown audio provider "${id}".`);
  return f();
}

export function listProviders() {
  return PROVIDER_IDS.map((id) => { const p = getProvider(id); return { id, label: p.label, configured: p.configured() }; });
}
