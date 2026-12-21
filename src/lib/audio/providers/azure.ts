/**
 * Microsoft Azure AI Speech adapter (neural text-to-speech). Server-only: the key is read from AZURE_SPEECH_KEY,
 * the region from AZURE_SPEECH_REGION (e.g. "centralindia"), and both stay on the server.
 * API reference: https://learn.microsoft.com/azure/ai-services/speech-service/rest-text-to-speech
 *
 * Azure has no shared voice library and no model choice; the only setting that applies is speed (SSML prosody rate).
 */
import { ProviderError, type ModelInfo, type SynthesisRequest, type SynthesisResult, type TtsProvider, type VoiceInfo, type VoiceSearch } from "../types";

type AzureVoice = {
  ShortName: string; DisplayName?: string; LocalName?: string; Gender?: string; Locale: string; LocaleName?: string;
  VoiceType?: string; StyleList?: string[]; SecondaryLocaleList?: string[]; WordsPerMinute?: string;
};

const LOCALE = { mr: "mr-IN", en: "en-IN" } as const;

export function escapeXml(s: string) {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

/** SSML for one narration: the voice's locale is pinned so Marathi is read as Marathi. */
export function ssml(req: SynthesisRequest): string {
  const rate = Math.round((req.settings.speed - 1) * 100);
  const locale = LOCALE[req.lang];
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${locale}">`
    + `<voice name="${escapeXml(req.voiceId)}"><lang xml:lang="${locale}"><prosody rate="${rate >= 0 ? "+" : ""}${rate}%">${escapeXml(req.text)}</prosody></lang></voice></speak>`;
}

export function azureSpeech(
  apiKey = process.env.AZURE_SPEECH_KEY,
  region = process.env.AZURE_SPEECH_REGION || "centralindia",
  fetcher: typeof fetch = fetch,
): TtsProvider {
  const base = `https://${region}.tts.speech.microsoft.com`;
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    if (!apiKey) throw new ProviderError("AZURE_SPEECH_KEY is not set on the server.");
    if (!/^[a-z0-9]+$/.test(region)) throw new ProviderError("AZURE_SPEECH_REGION must be a region name such as centralindia.");
    const res = await fetcher(base + path, { ...init, headers: { "Ocp-Apim-Subscription-Key": apiKey, "User-Agent": "gita-platform", ...init.headers } });
    if (res.ok) return res;
    const detail = (await res.text().catch(() => "")).slice(0, 200);
    if (res.status === 401 || res.status === 403) throw new ProviderError("Azure rejected the Speech key (check the key and that the region matches the resource).", res.status);
    if (res.status === 429) throw new ProviderError("Azure Speech rate limit reached (the free tier allows a limited number of requests per minute); retrying.", 429, true);
    throw new ProviderError(`Azure Speech error ${res.status}${detail ? `: ${detail}` : ""}`, res.status, res.status >= 500);
  }

  return {
    id: "azure",
    label: "Microsoft Azure Speech",
    configured: () => !!apiKey,

    async listVoices(q: VoiceSearch): Promise<VoiceInfo[]> {
      const list = await (await call("/cognitiveservices/voices/list")).json() as AzureVoice[];
      const want = q.lang ? LOCALE[q.lang] : undefined;
      const s = q.search?.toLowerCase();
      return list
        .filter((v) => !want || v.Locale === want || v.SecondaryLocaleList?.includes(want))
        .filter((v) => !q.gender || v.Gender?.toLowerCase() === q.gender)
        .filter((v) => !s || `${v.ShortName} ${v.DisplayName} ${v.LocalName}`.toLowerCase().includes(s))
        .map((v): VoiceInfo => ({
          provider: "azure", source: "account", voiceId: v.ShortName, name: `${v.DisplayName ?? v.ShortName} (${v.Locale})`,
          gender: v.Gender?.toLowerCase(), accent: v.LocaleName, language: v.Locale.slice(0, 2),
          description: [v.VoiceType, v.StyleList?.length ? `styles: ${v.StyleList.join(", ")}` : "", v.WordsPerMinute ? `${v.WordsPerMinute} wpm` : ""].filter(Boolean).join(" · "),
          verifiedLanguages: [...new Set([v.Locale, ...(v.SecondaryLocaleList ?? [])].map((l) => l.slice(0, 2)))],
        }));
    },

    async listModels(): Promise<ModelInfo[]> {
      return [{ modelId: "neural", name: "Azure Neural", languages: ["mr", "en"], canTts: true }];
    },

    async synthesize(req: SynthesisRequest): Promise<SynthesisResult> {
      const res = await call("/cognitiveservices/v1", {
        method: "POST",
        headers: { "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-48khz-192kbitrate-mono-mp3" },
        body: ssml(req),
      });
      const audio = new Uint8Array(await res.arrayBuffer());
      if (audio.length < 1000) throw new ProviderError("Azure returned an unexpectedly small audio file.", res.status, true);
      return { audio, mime: "audio/mpeg", ext: "mp3", characters: req.text.length, requestId: res.headers.get("x-requestid") ?? undefined };
    },
  };
}
