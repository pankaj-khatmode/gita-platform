/**
 * ElevenLabs adapter (server-only: the key is read from ELEVENLABS_API_KEY and sent only from the server).
 * API reference: https://elevenlabs.io/docs/api-reference
 */
import { ProviderError, type ModelInfo, type SynthesisRequest, type SynthesisResult, type TtsProvider, type VoiceInfo, type VoiceSearch } from "../types";

const BASE = "https://api.elevenlabs.io";
/** Models that accept language_code. Sending it pins the language (Marathi is otherwise at risk of Hindi-style reading).
 *  Checked against the API: eleven_v3 accepts "mr"; eleven_multilingual_v2 rejects language_code "mr". */
const LANGUAGE_CODE_MODELS = /^(eleven_v3|eleven_flash_v2_5|eleven_turbo_v2_5)/;

type Labels = Record<string, string | undefined>;
type Verified = { language?: string; model_id?: string; accent?: string; preview_url?: string };
type AccountVoice = { voice_id: string; name: string; category?: string; labels?: Labels; preview_url?: string; description?: string; verified_languages?: Verified[] };
type SharedVoice = {
  public_owner_id: string; voice_id: string; name: string; accent?: string; gender?: string; age?: string; language?: string;
  description?: string; preview_url?: string; category?: string; verified_languages?: Verified[];
};

export function elevenLabs(apiKey = process.env.ELEVENLABS_API_KEY, fetcher: typeof fetch = fetch): TtsProvider {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    if (!apiKey) throw new ProviderError("ELEVENLABS_API_KEY is not set on the server.");
    const res = await fetcher(BASE + path, { ...init, headers: { "xi-api-key": apiKey, ...(init.body ? { "content-type": "application/json" } : {}), ...init.headers } });
    if (res.ok) return res;
    let detail = "";
    try {
      const j = await res.json() as { detail?: { message?: string; status?: string } | string };
      detail = typeof j.detail === "string" ? j.detail : j.detail?.message ?? "";
    } catch { /* not JSON */ }
    const perm = /missing the permission (\w+)/.exec(detail)?.[1];
    if (perm) throw new ProviderError(`The ElevenLabs API key lacks the "${perm}" permission. Enable it under ElevenLabs → Developers → API keys.`, res.status);
    if (res.status === 401) throw new ProviderError("ElevenLabs rejected the API key.", 401);
    if (res.status === 402) throw new ProviderError(`ElevenLabs needs a paid plan for this: ${detail || "payment required"}`, 402);
    if (res.status === 429) throw new ProviderError("ElevenLabs rate limit or quota reached; try again shortly.", 429, true);
    throw new ProviderError(`ElevenLabs error ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`, res.status, res.status >= 500);
  }

  const verified = (v?: Verified[]) => [...new Set((v ?? []).map((x) => x.language).filter((x): x is string => !!x))];

  return {
    id: "elevenlabs",
    label: "ElevenLabs",
    configured: () => !!apiKey,

    async listVoices(q: VoiceSearch): Promise<VoiceInfo[]> {
      if (q.source === "library") {
        const p = new URLSearchParams({ page_size: "60" });
        if (q.lang) p.set("language", q.lang);
        if (q.gender) p.set("gender", q.gender);
        if (q.search) p.set("search", q.search);
        const j = await (await call(`/v1/shared-voices?${p}`)).json() as { voices?: SharedVoice[] };
        return (j.voices ?? []).map((v) => ({
          provider: "elevenlabs", source: "library", voiceId: v.voice_id, ownerId: v.public_owner_id, name: v.name,
          gender: v.gender, age: v.age, accent: v.accent, language: v.language, description: v.description,
          previewUrl: v.preview_url ?? v.verified_languages?.find((x) => x.language === q.lang)?.preview_url,
          category: v.category, verifiedLanguages: verified(v.verified_languages),
        }));
      }
      const p = new URLSearchParams({ page_size: "100" });
      if (q.search) p.set("search", q.search);
      const j = await (await call(`/v2/voices?${p}`)).json() as { voices?: AccountVoice[] };
      return (j.voices ?? [])
        .map((v): VoiceInfo => ({
          provider: "elevenlabs", source: "account", voiceId: v.voice_id, name: v.name, category: v.category,
          gender: v.labels?.gender, age: v.labels?.age, accent: v.labels?.accent, language: v.labels?.language,
          description: v.description ?? v.labels?.description, previewUrl: v.preview_url, verifiedLanguages: verified(v.verified_languages),
        }))
        .filter((v) => !q.gender || !v.gender || v.gender === q.gender);
    },

    async listModels(): Promise<ModelInfo[]> {
      const j = await (await call("/v1/models")).json() as { model_id: string; name: string; can_do_text_to_speech?: boolean; languages?: { language_id: string }[] }[];
      return j.map((m) => ({ modelId: m.model_id, name: m.name, canTts: m.can_do_text_to_speech !== false, languages: (m.languages ?? []).map((l) => l.language_id) }));
    },

    async addLibraryVoice({ ownerId, voiceId, name }) {
      const j = await (await call(`/v1/voices/add/${encodeURIComponent(ownerId)}/${encodeURIComponent(voiceId)}`, { method: "POST", body: JSON.stringify({ new_name: name }) })).json() as { voice_id: string };
      return j.voice_id;
    },

    async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
      const s = req.settings;
      const body = {
        text: req.text,
        model_id: req.modelId,
        voice_settings: { stability: s.stability, similarity_boost: s.similarityBoost, style: s.style, use_speaker_boost: s.speakerBoost, speed: s.speed },
        ...(LANGUAGE_CODE_MODELS.test(req.modelId) ? { language_code: req.lang } : {}),
      };
      const res = await call(`/v1/text-to-speech/${encodeURIComponent(req.voiceId)}?output_format=mp3_44100_128`, { method: "POST", body: JSON.stringify(body) });
      const audio = new Uint8Array(await res.arrayBuffer());
      if (audio.length < 1000) throw new ProviderError("ElevenLabs returned an unexpectedly small audio file.", res.status, true);
      const charHeader = Number(res.headers.get("character-cost") ?? res.headers.get("x-character-count"));
      return { audio, mime: "audio/mpeg", ext: "mp3", characters: Number.isFinite(charHeader) && charHeader > 0 ? charHeader : req.text.length, requestId: res.headers.get("request-id") ?? undefined };
    },
  };
}
