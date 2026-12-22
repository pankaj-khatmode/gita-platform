import { beforeEach, describe, expect, it, vi } from "vitest";
import { synthesizeWithProfile, type VoiceProfile } from "@/lib/audio/generate";
import { cleanForSpeech, narrationHash, narrationText, speakableIast } from "@/lib/audio/narration";
import { elevenLabs } from "@/lib/audio/providers/elevenlabs";
import { withRetry } from "@/lib/audio/retry";
import { DEFAULT_SETTINGS, ProviderError, type TtsProvider } from "@/lib/audio/types";
import { fakeDb, op } from "./fake-supabase";

const mp3 = new Uint8Array(4000).fill(7);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("ElevenLabs adapter", () => {
  it("sends the key only in the xi-api-key header and maps the request", async () => {
    const fetcher = vi.fn(async () => new Response(mp3, { status: 200, headers: { "character-cost": "152", "request-id": "r1" } }));
    const p = elevenLabs("secret", fetcher as unknown as typeof fetch);
    const r = await p.synthesize({ text: "नमस्कार", voiceId: "v1", modelId: "eleven_v3", lang: "mr", settings: DEFAULT_SETTINGS });
    expect(r).toMatchObject({ mime: "audio/mpeg", ext: "mp3", characters: 152, requestId: "r1" });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.elevenlabs.io/v1/text-to-speech/v1?output_format=mp3_44100_128");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("secret");
    expect(String(init.body)).not.toContain("secret");
    expect(JSON.parse(String(init.body))).toMatchObject({ text: "नमस्कार", model_id: "eleven_v3", voice_settings: { stability: 0.6, speed: 0.92 }, language_code: "mr" });
    await p.synthesize({ text: "Hello", voiceId: "v1", modelId: "eleven_multilingual_v2", lang: "en", settings: DEFAULT_SETTINGS });
    expect(JSON.parse(String((fetcher.mock.calls[1] as unknown as [string, RequestInit])[1].body))).not.toHaveProperty("language_code");
  });

  it("explains a missing API-key permission and refuses without a key", async () => {
    const fetcher = vi.fn(async () => json({ detail: { message: "The API key you used is missing the permission voices_read to execute this operation." } }, 401));
    await expect(elevenLabs("k", fetcher as unknown as typeof fetch).listVoices({ source: "library", lang: "mr" })).rejects.toThrow(/lacks the "voices_read" permission/);
    await expect(elevenLabs("", fetcher as unknown as typeof fetch).listModels()).rejects.toThrow(/ELEVENLABS_API_KEY/);
  });

  it("maps shared-library voices with language filters", async () => {
    const fetcher = vi.fn(async () => json({ voices: [{ public_owner_id: "o1", voice_id: "v9", name: "Dr Joshi", gender: "male", language: "mr", verified_languages: [{ language: "mr", preview_url: "https://p/mr.mp3" }] }] }));
    const voices = await elevenLabs("k", fetcher as unknown as typeof fetch).listVoices({ source: "library", lang: "mr", gender: "male", search: "Dr Joshi" });
    expect(String((fetcher.mock.calls[0] as unknown as [string])[0])).toContain("/v1/shared-voices?page_size=60&language=mr&gender=male&search=Dr+Joshi");
    expect(voices[0]).toMatchObject({ voiceId: "v9", ownerId: "o1", source: "library", previewUrl: "https://p/mr.mp3", verifiedLanguages: ["mr"] });
  });

  it("marks rate limits and server errors as retryable, client errors not", async () => {
    for (const [status, retryable] of [[429, true], [503, true], [400, false]] as const) {
      const p = elevenLabs("k", (async () => json({ detail: "x" }, status)) as unknown as typeof fetch);
      const err = await p.listModels().catch((e) => e);
      expect(err).toBeInstanceOf(ProviderError);
      expect(err.retryable).toBe(retryable);
    }
  });
});

describe("withRetry", () => {
  it("retries retryable errors and gives up on others", async () => {
    const sleep = vi.fn(async () => {});
    let n = 0;
    await expect(withRetry(async () => { if (++n < 3) throw new ProviderError("busy", 429, true); return "ok"; }, { sleep })).resolves.toBe("ok");
    expect(sleep).toHaveBeenCalledTimes(2);
    n = 0;
    await expect(withRetry(async () => { n++; throw new ProviderError("bad", 400); }, { sleep })).rejects.toThrow("bad");
    expect(n).toBe(1);
  });
});

describe("narration text", () => {
  it("reads the site's own 2.47 texts and nothing for missing ones", () => {
    expect(narrationText("2.47", "english")).toMatch(/^Your right is to action alone/);
    expect(narrationText("2.47", "marathi_bhavarth")).toMatch(/[\u0900-\u097F]/);
    expect(narrationText("1.2", "english_explanation")).toBeUndefined();
    expect(narrationText("99.1", "english")).toBeUndefined();
  });
  it("removes markup and turns dandas into pauses", () => {
    expect(cleanForSpeech("**Karma** yoga [3]", "en")).toBe("Karma yoga");
    expect(cleanForSpeech("कर्म कर । फळ नको", "mr")).toBe("कर्म कर. फळ नको");
  });
  it("spells IAST names for the English voice only, leaving plain English words alone", () => {
    expect(speakableIast("Dhṛtarāṣṭra said: O Sañjaya, Cekitāna and Śaibya; accept the dharma"))
      .toBe("Dhritarashtra said: O Sanjaya, Chekitana and Shaibya; accept the dharma");
    expect(cleanForSpeech("Kṛṣṇa", "en")).toBe("Krishna");
    expect(cleanForSpeech("कृष्ण", "mr")).toBe("कृष्ण");
  });
  it("hash changes with voice, model or settings", () => {
    const base = { text: "t", provider: "elevenlabs", voiceId: "v", modelId: "m", settings: DEFAULT_SETTINGS };
    const h = narrationHash(base);
    expect(narrationHash({ ...base })).toBe(h);
    expect(narrationHash({ ...base, voiceId: "w" })).not.toBe(h);
    expect(narrationHash({ ...base, settings: { ...DEFAULT_SETTINGS, speed: 1 } })).not.toBe(h);
  });
});

describe("synthesizeWithProfile", () => {
  const profile: VoiceProfile = { id: 1, lang: "mr", provider: "x", voice_id: "lib1", voice_name: "Sharad", library_owner_id: "own", model_id: "m", settings: DEFAULT_SETTINGS, status: "candidate" };
  const result = { audio: mp3, mime: "audio/mpeg", ext: "mp3", characters: 10 };
  it("adds a shared voice to the account once when the provider requires it", async () => {
    const synth = vi.fn().mockRejectedValueOnce(new ProviderError("voice not found", 404)).mockResolvedValueOnce(result);
    const add = vi.fn(async () => "acct1");
    const saved = vi.fn(async () => {});
    const p = { synthesize: synth, addLibraryVoice: add } as unknown as TtsProvider;
    await expect(synthesizeWithProfile(p, profile, "t", saved)).resolves.toBe(result);
    expect(add).toHaveBeenCalledWith({ ownerId: "own", voiceId: "lib1", name: "Sharad" });
    expect(saved).toHaveBeenCalledWith("acct1");
    expect(synth.mock.calls[1][0].voiceId).toBe("acct1");
  });
  it("does not add voices for other errors", async () => {
    const add = vi.fn();
    const p = { synthesize: vi.fn().mockRejectedValue(new ProviderError("quota", 401)), addLibraryVoice: add } as unknown as TtsProvider;
    await expect(synthesizeWithProfile(p, profile, "t")).rejects.toThrow("quota");
    expect(add).not.toHaveBeenCalled();
  });
});

// ───────────── server actions ─────────────
vi.mock("server-only", () => ({}));
class Redirect extends Error { constructor(public url: string) { super(url); } }
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Redirect(url); } }));
const requireRole = vi.fn();
vi.mock("@/lib/supabase/session", () => ({ requireRole }));
const synthesize = vi.fn();
vi.mock("@/lib/audio/providers", () => ({ getProvider: () => ({ id: "elevenlabs", synthesize, listVoices: vi.fn(), listModels: vi.fn() }) }));
const actions = await import("@/app/admin/voices/actions");

async function run(fn: (fd: FormData) => Promise<void>, fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  try { await fn(fd); } catch (e) {
    if (!(e instanceof Redirect)) throw e;
    const u = new URL(e.url, "http://x");
    return { msg: u.searchParams.get("msg"), error: u.searchParams.get("error") };
  }
  throw new Error("no redirect");
}
let db: ReturnType<typeof fakeDb> & { uploads?: string[] };
const as = (roles: string[]) => requireRole.mockImplementation(async (...allowed: string[]) => {
  if (!roles.includes("admin") && !allowed.some((r) => roles.includes(r))) throw new Error("You do not have permission for this action.");
  return { state: "staff", db, userId: "me", roles };
});
const profileRow = { id: 5, lang: "mr", provider: "elevenlabs", voice_id: "v1", voice_name: "Dr Joshi", library_owner_id: null, model_id: "eleven_v3", settings: {}, status: "candidate" };

beforeEach(() => { requireRole.mockReset(); synthesize.mockReset(); });

describe("voice actions", () => {
  it("are admin-only", async () => {
    db = fakeDb(); as(["editor", "reviewer"]);
    expect((await run(actions.generateSample, { profile_id: "5", kind: "marathi" })).error).toMatch(/permission/);
    expect((await run(actions.decideVoice, { profile_id: "5", decision: "approved" })).error).toMatch(/permission/);
    expect(await actions.searchVoices({ provider: "elevenlabs", source: "library", lang: "mr" })).toEqual({ ok: false, message: expect.stringMatching(/permission/) });
  });

  it("generates a 2.47 sample once, in the voice's language only", async () => {
    let existing: unknown = null;
    db = fakeDb({ voice_profiles: () => ({ data: profileRow }), voice_samples: (ops) => (ops.some((o) => o[0] === "insert") ? {} : { data: existing }) });
    const uploads: string[] = [];
    (db.storage as unknown as { from: () => object }).from = () => ({ upload: async (p: string) => { uploads.push(p); return { error: null }; } });
    as(["admin"]);
    expect((await run(actions.generateSample, { profile_id: "5", kind: "english" })).error).toMatch(/another language/);
    synthesize.mockResolvedValue({ audio: mp3, mime: "audio/mpeg", ext: "mp3", characters: 140 });
    const r = await run(actions.generateSample, { profile_id: "5", kind: "marathi" });
    expect(r.msg).toMatch(/Generated Marathi translation for Dr Joshi \(140 characters\)/);
    expect(synthesize.mock.calls[0][0]).toMatchObject({ voiceId: "v1", modelId: "eleven_v3", lang: "mr", text: expect.stringMatching(/^तुझा अधिकार/) });
    expect(uploads[0]).toMatch(/^mr\/5\/2\.47-marathi-[0-9a-f]{12}\.mp3$/);
    const ins = op(db.calls.filter((c) => c.table === "voice_samples").at(-1), "insert")![1];
    expect(ins).toMatchObject({ profile_id: 5, ref: "2.47", kind: "marathi", characters: 140 });
    existing = { id: 1 };
    synthesize.mockClear();
    expect((await run(actions.generateSample, { profile_id: "5", kind: "marathi" })).msg).toMatch(/already exists/);
    expect(synthesize).not.toHaveBeenCalled();
  });

  it("approval needs commercial rights, a listened sample, and explicit replacement of the current voice", async () => {
    let count = 0;
    let current: unknown = null;
    db = fakeDb({
      voice_profiles: (ops) => (ops.some((o) => o[0] === "neq") ? { data: current } : ops.some((o) => o[0] === "update") ? {} : { data: profileRow }),
      voice_samples: () => ({ count }),
    });
    as(["admin"]);
    expect((await run(actions.decideVoice, { profile_id: "5", decision: "approved" })).error).toMatch(/commercial use/);
    expect((await run(actions.decideVoice, { profile_id: "5", decision: "approved", commercial_rights: "on" })).error).toMatch(/Listen to at least one sample/);
    count = 2; current = { id: 9, voice_name: "Sharad" };
    expect((await run(actions.decideVoice, { profile_id: "5", decision: "approved", commercial_rights: "on" })).error).toMatch(/Sharad is already the approved voice/);
    const r = await run(actions.decideVoice, { profile_id: "5", decision: "approved", commercial_rights: "on", replace_approved: "on" });
    expect(r.msg).toMatch(/now the approved Marathi voice.*Bulk generation stays off/);
    const updates = db.calls.filter((c) => c.table === "voice_profiles" && op(c, "update")).map((c) => op(c, "update")![1]);
    expect(updates).toEqual([{ status: "candidate" }, { status: "approved", notes: null, commercial_rights_confirmed: true }]);
  });
});

describe("Azure Speech adapter", () => {
  it("builds SSML pinned to the locale, with speed as prosody rate and text escaped", async () => {
    const { ssml } = await import("@/lib/audio/providers/azure");
    const x = ssml({ text: "कर्म <आणि> फळ & \"अर्थ\"", voiceId: "mr-IN-ManoharNeural", modelId: "neural", lang: "mr", settings: { ...DEFAULT_SETTINGS, speed: 0.92 } });
    expect(x).toContain('xml:lang="mr-IN"');
    expect(x).toContain('<voice name="mr-IN-ManoharNeural">');
    expect(x).toContain('<prosody rate="-8%">कर्म &lt;आणि&gt; फळ &amp; &quot;अर्थ&quot;</prosody>');
  });

  it("sends the key in its header to the configured region and returns MP3", async () => {
    const { azureSpeech } = await import("@/lib/audio/providers/azure");
    const fetcher = vi.fn(async () => new Response(mp3, { status: 200, headers: { "x-requestid": "az1" } }));
    const r = await azureSpeech("azkey", "centralindia", fetcher as unknown as typeof fetch)
      .synthesize({ text: "Your right is to action alone.", voiceId: "en-IN-PrabhatNeural", modelId: "neural", lang: "en", settings: DEFAULT_SETTINGS });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://centralindia.tts.speech.microsoft.com/cognitiveservices/v1");
    expect(init.headers).toMatchObject({ "Ocp-Apim-Subscription-Key": "azkey", "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-48khz-192kbitrate-mono-mp3" });
    expect(String(init.body)).not.toContain("azkey");
    expect(r).toMatchObject({ mime: "audio/mpeg", characters: 30, requestId: "az1" });
  });

  it("lists male voices for the Indian locale only and refuses a bad region", async () => {
    const { azureSpeech } = await import("@/lib/audio/providers/azure");
    const list = [
      { ShortName: "mr-IN-ManoharNeural", DisplayName: "Manohar", Gender: "Male", Locale: "mr-IN", LocaleName: "Marathi (India)", VoiceType: "Neural" },
      { ShortName: "mr-IN-AarohiNeural", DisplayName: "Aarohi", Gender: "Female", Locale: "mr-IN" },
      { ShortName: "hi-IN-MadhurNeural", DisplayName: "Madhur", Gender: "Male", Locale: "hi-IN" },
    ];
    const v = await azureSpeech("k", "centralindia", (async () => json(list)) as unknown as typeof fetch).listVoices({ source: "account", lang: "mr", gender: "male" });
    expect(v.map((x) => x.voiceId)).toEqual(["mr-IN-ManoharNeural"]);
    expect(v[0]).toMatchObject({ provider: "azure", name: "Manohar (mr-IN)", gender: "male" });
    await expect(azureSpeech("k", "evil.com/x").listModels().then(() => azureSpeech("k", "evil.com/x").listVoices({ source: "account" }))).rejects.toThrow(/region name/);
  });
});
