/**
 * Voice audition from the command line (works before Supabase is connected).
 * Generates Bhagavad Gita 2.47 samples for candidate Marathi and English male voices and writes a comparison page.
 *
 *   ELEVENLABS_API_KEY=… npx tsx scripts/audition.ts                      # discover candidates and generate
 *   npx tsx scripts/audition.ts --list                                     # only list candidates, no generation
 *   npx tsx scripts/audition.ts --voice mr:VOICE_ID:Name --voice en:VOICE_ID:Name   # explicit voices
 *   npx tsx scripts/audition.ts --shortlist content/voice-shortlist.json       # the saved shortlist
 *   AZURE_SPEECH_KEY=… AZURE_SPEECH_REGION=centralindia npx tsx scripts/audition.ts --provider azure   # free Azure voices
 *   options: --ref 2.47  --max 4 (per language)  --names "Dr Joshi,Sharad"  --out audition-samples
 *
 * Nothing is generated twice: a sample whose text, voice, model and settings are unchanged is skipped.
 * No Sanskrit is synthesised: Sanskrit audio must be a human recording.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { narrationHash, narrationText } from "../src/lib/audio/narration";
import { azureSpeech } from "../src/lib/audio/providers/azure";
import { elevenLabs } from "../src/lib/audio/providers/elevenlabs";
import { withRetry } from "../src/lib/audio/retry";
import { DEFAULT_SETTINGS, KIND_LABEL, ProviderError, type ModelInfo, type NarrationKind, type NarrationLang, type VoiceInfo } from "../src/lib/audio/types";
import { getVerseByRef as findVerse } from "../src/lib/content/data";

const args = process.argv.slice(2);
const opt = (k: string, d?: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const all = (k: string) => args.flatMap((a, i) => (a === `--${k}` ? [args[i + 1]] : []));
const REF = opt("ref", "2.47")!;
const MAX = Number(opt("max", "4"));
const OUT = opt("out", "audition-samples")!;
const NAMES = (opt("names", "Dr Joshi,Sharad") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const LIST_ONLY = args.includes("--list");

const PROVIDER = opt("provider", "elevenlabs")!;
const p = PROVIDER === "azure" ? azureSpeech() : elevenLabs();
const KINDS: Record<NarrationLang, NarrationKind[]> = { mr: ["marathi", "marathi_bhavarth"], en: ["english", "english_explanation"] };
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "voice";

async function tryOr<T>(what: string, f: () => Promise<T>, fallback: T): Promise<T> {
  try { return await f(); } catch (e) { console.warn(`! ${what}: ${(e as Error).message}`); return fallback; }
}

async function candidates(lang: NarrationLang): Promise<VoiceInfo[]> {
  const fromFile = opt("shortlist") ? (JSON.parse(readFileSync(opt("shortlist")!, "utf8"))[lang] as [string, string][]).map(([id, name]) => `${lang}:${id}:${name}`) : [];
  const explicit = [...all("voice"), ...fromFile].map((v) => v.split(":")).filter(([l]) => l === lang)
    .map(([, voiceId, ...name]): VoiceInfo => ({ provider: "elevenlabs", source: "account", voiceId, name: name.join(":") || voiceId, verifiedLanguages: [] }));
  if (explicit.length) return explicit;
  if (PROVIDER === "azure") return tryOr(`Azure ${lang} male voices`, () => p.listVoices({ source: "account", lang, gender: "male" }), []);
  const found: VoiceInfo[] = [];
  if (lang === "mr") for (const n of NAMES) found.push(...await tryOr(`search "${n}"`, () => p.listVoices({ source: "library", search: n }), []));
  const lib = await tryOr(`library ${lang} male`, () => p.listVoices({ source: "library", lang, gender: "male", ...(lang === "en" ? { search: "indian" } : {}) }), []);
  const own = await tryOr("account voices", () => p.listVoices({ source: "account", gender: "male" }), []);
  const ranked = [
    ...found.filter((v) => !v.gender || v.gender === "male"),
    ...lib.filter((v) => (lang === "mr" ? v.verifiedLanguages.includes("mr") || v.language === "mr" : /indian/i.test(`${v.accent} ${v.description}`))),
    ...lib,
    ...own.filter((v) => v.verifiedLanguages.includes(lang) || (lang === "en" && /indian/i.test(`${v.accent}`))),
  ];
  const seen = new Set<string>();
  return ranked.filter((v) => !seen.has(v.voiceId) && seen.add(v.voiceId)).slice(0, MAX);
  // (explicit / shortlist voices are used as given, without the MAX limit)
}

function pickModel(models: ModelInfo[], lang: NarrationLang): { modelId: string; verified: boolean } {
  if (PROVIDER === "azure") return { modelId: "neural", verified: true };
  const prefs = lang === "mr" ? ["eleven_v3", "eleven_multilingual_v2", "eleven_flash_v2_5"] : ["eleven_multilingual_v2", "eleven_v3"];
  for (const id of prefs) {
    const m = models.find((x) => x.modelId === id);
    if (m && m.canTts && m.languages.includes(lang)) return { modelId: id, verified: true };
  }
  const any = models.find((m) => m.canTts && m.languages.includes(lang));
  if (any) return { modelId: any.modelId, verified: true };
  return { modelId: prefs[0], verified: false };
}

type Row = { lang: NarrationLang; voice: VoiceInfo; modelId: string; modelVerified: boolean; kind: NarrationKind; file?: string; error?: string; text: string; chars?: number };

async function main() {
  if (!p.configured()) throw new Error(`Set ${PROVIDER === "azure" ? "AZURE_SPEECH_KEY" : "ELEVENLABS_API_KEY"} (any placeholder works if a proxy injects the real key).`);
  const models = await tryOr("models", () => p.listModels(), []);
  const manifestPath = join(OUT, `manifest-${PROVIDER}.json`);
  const previous: Record<string, string> = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")).hashes ?? {} : {};
  const hashes: Record<string, string> = {};
  const rows: Row[] = [];
  let spent = 0;
  for (const lang of ["mr", "en"] as const) {
    const voices = await candidates(lang);
    const { modelId, verified } = pickModel(models, lang);
    console.log(`\n${lang === "mr" ? "Marathi" : "English"} candidates (model ${modelId}${verified ? "" : ", language support not confirmed: models_read permission missing"}):`);
    for (const v of voices) console.log(`  - ${v.name} [${v.voiceId}] ${[v.gender, v.age, v.accent, v.language, v.source].filter(Boolean).join(", ")}${v.verifiedLanguages.length ? ` verified: ${v.verifiedLanguages.join("/")}` : ""}`);
    if (!voices.length) console.log("  (none found — pass --voice LANG:VOICE_ID:Name, or enable the voices_read permission)");
    if (LIST_ONLY) continue;
    for (const voice of voices) {
      for (const kind of KINDS[lang]) {
        const text = narrationText(REF, kind);
        if (!text) continue;
        const hash = narrationHash({ text, provider: PROVIDER, voiceId: voice.voiceId, modelId, settings: DEFAULT_SETTINGS });
        const file = join(lang, `${PROVIDER}__${slug(voice.name)}__${modelId}__${kind}.mp3`);
        const row: Row = { lang, voice, modelId, modelVerified: verified, kind, text };
        rows.push(row);
        hashes[file] = hash;
        if (previous[file] === hash && existsSync(join(OUT, file))) { row.file = file; console.log(`  = ${file} (unchanged, skipped)`); continue; }
        try {
          const r = await withRetry(() => p.synthesize({ text, voiceId: voice.voiceId, modelId, lang, settings: DEFAULT_SETTINGS }));
          mkdirSync(join(OUT, lang), { recursive: true });
          writeFileSync(join(OUT, file), r.audio);
          row.file = file; row.chars = r.characters; spent += r.characters;
          console.log(`  ✓ ${file} (${r.characters} characters)`);
        } catch (e) {
          row.error = e instanceof ProviderError ? e.message : String(e);
          delete hashes[file];
          console.log(`  ✗ ${voice.name} / ${kind}: ${row.error}`);
        }
      }
    }
  }
  if (LIST_ONLY) return;
  mkdirSync(OUT, { recursive: true });
  writeFileSync(manifestPath, JSON.stringify({ ref: REF, settings: DEFAULT_SETTINGS, hashes }, null, 1));
  writeFileSync(join(OUT, `${PROVIDER}-2.47.html`), page(rows));
  console.log(`\nCharacters used this run: ${spent}. Open ${join(OUT, `${PROVIDER}-2.47.html`)} to compare.`);
}

const esc = (s = "") => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function page(rows: Row[]) {
  const v = findVerse(REF);
  const section = (lang: NarrationLang) => {
    const byVoice = new Map<string, Row[]>();
    for (const r of rows.filter((x) => x.lang === lang)) byVoice.set(r.voice.voiceId, [...(byVoice.get(r.voice.voiceId) ?? []), r]);
    return [...byVoice.values()].map((rs) => {
      const vo = rs[0].voice;
      return `<article><h3>${esc(vo.name)} <small>${esc([vo.gender, vo.age, vo.accent, vo.language].filter(Boolean).join(" · "))}</small></h3>
<p class="meta">${PROVIDER === "azure" ? "Azure" : "ElevenLabs"} voice <code>${esc(vo.voiceId)}</code> · model <code>${esc(rs[0].modelId)}</code>${rs[0].modelVerified ? "" : " (Marathi support not confirmed)"}${vo.description ? ` · ${esc(vo.description)}` : ""}</p>
${rs.map((r) => `<div class="row"><span>${KIND_LABEL[r.kind]}</span>${r.file ? `<audio controls preload="none" src="${esc(r.file)}"></audio>` : `<em class="err">${esc(r.error)}</em>`}</div>`).join("\n")}
</article>`;
    }).join("\n") || "<p>No samples.</p>";
  };
  const texts = (["marathi", "marathi_bhavarth", "english", "english_explanation"] as NarrationKind[]).map((k) => `<dt>${KIND_LABEL[k]}</dt><dd>${esc(narrationText(REF, k))}</dd>`).join("");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Voice audition · Bhagavad Gita ${REF}</title>
<style>body{font-family:Georgia,serif;background:#fbf6ec;color:#1d2a4d;max-width:860px;margin:auto;padding:24px}h1,h2{font-weight:normal}article{background:#fff;border:1px solid #e8d9b5;border-radius:12px;padding:14px 18px;margin:12px 0}
.row{display:flex;align-items:center;gap:12px;margin:6px 0;flex-wrap:wrap}.row span{width:190px;font-size:14px}audio{flex:1;min-width:240px}.meta{font-size:13px;color:#6b6b6b}.err{color:#a11}.sa{font-size:22px;line-height:1.6}dt{font-weight:bold;margin-top:8px}small{color:#6b6b6b;font-size:13px}</style>
<h1>Voice audition — Bhagavad Gītā ${REF}</h1>
<p>AI narration samples for approval. Same text, same settings (stability ${DEFAULT_SETTINGS.stability}, style ${DEFAULT_SETTINGS.style}, speed ${DEFAULT_SETTINGS.speed}) for every voice, so only the voice differs. <strong>Sanskrit is not synthesised</strong>: it will be a human recording.</p>
<p class="sa">${(v?.sanskrit ?? []).map(esc).join("<br>")}</p>
<h2>Marathi (male)</h2>${section("mr")}
<h2>English (male)</h2>${section("en")}
<details><summary>Text that was read</summary><dl>${texts}</dl></details>
</html>`;
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
