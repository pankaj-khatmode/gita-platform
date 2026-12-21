/**
 * Shared synthesis step for audition samples (now) and per-verse generation (after approval).
 * Server-only: it talks to the provider with the server's key.
 */
import { withRetry } from "./retry";
import { ProviderError, type NarrationLang, type SynthesisResult, type TtsProvider, type VoiceSettings } from "./types";

export type VoiceProfile = {
  id: number;
  lang: NarrationLang;
  provider: string;
  voice_id: string;
  voice_name: string;
  library_owner_id: string | null;
  model_id: string;
  settings: VoiceSettings;
  status: "candidate" | "approved" | "rejected";
};

/**
 * Synthesises text with a profile's voice. If the provider says a shared-library voice must first be added to the
 * account, it is added once and the new voice id is reported through onVoiceAdded so it can be stored.
 */
export async function synthesizeWithProfile(
  provider: TtsProvider,
  profile: VoiceProfile,
  text: string,
  onVoiceAdded?: (voiceId: string) => Promise<void>,
): Promise<SynthesisResult> {
  const run = (voiceId: string) => withRetry(() => provider.synthesize({ text, voiceId, modelId: profile.model_id, lang: profile.lang, settings: profile.settings }));
  try {
    return await run(profile.voice_id);
  } catch (e) {
    const notInAccount = e instanceof ProviderError && (e.status === 404 || /voice.*(not found|does not exist)/i.test(e.message));
    if (!notInAccount || !profile.library_owner_id || !provider.addLibraryVoice) throw e;
    const added = await provider.addLibraryVoice({ ownerId: profile.library_owner_id, voiceId: profile.voice_id, name: profile.voice_name });
    await onVoiceAdded?.(added);
    return run(added);
  }
}
