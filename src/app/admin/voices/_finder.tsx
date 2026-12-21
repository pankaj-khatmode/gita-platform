"use client";
import { useState } from "react";
import type { ModelInfo, NarrationLang, VoiceInfo } from "@/lib/audio/types";
import { Submit } from "../_client";
import { addCandidate, listModels, searchVoices } from "./actions";

const input = "mt-1 w-full rounded-md border border-sand bg-white px-3 py-2 text-sm";
const DEFAULT_MODEL: Record<string, Record<NarrationLang, string>> = {
  elevenlabs: { mr: "eleven_v3", en: "eleven_multilingual_v2" },
  azure: { mr: "neural", en: "neural" },
};
type ProviderOption = { id: string; label: string; configured: boolean };

/** Search the provider's voices (account or shared library) and add promising ones as audition candidates. */
export function VoiceFinder({ lang, providers, presets }: { lang: NarrationLang; providers: ProviderOption[]; presets: Record<string, string[]> }) {
  const [provider, setProvider] = useState(providers.find((p) => p.configured)?.id ?? providers[0].id);
  const hasLibrary = provider === "elevenlabs";
  const defaultModel = DEFAULT_MODEL[provider]?.[lang] ?? "default";
  const [source, setSource] = useState<"library" | "account">("library");
  const [search, setSearch] = useState("");
  const [voices, setVoices] = useState<VoiceInfo[] | null>(null);
  const [models, setModels] = useState<ModelInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = (id: string) => { setProvider(id); setVoices(null); setModels(null); setError(null); };
  const run = async (q = search, src = source) => {
    setBusy(true); setError(null);
    const [v, m] = await Promise.all([
      searchVoices({ provider, source: src, lang, gender: "male", search: q }),
      models ? Promise.resolve(null) : listModels(provider),
    ]);
    setBusy(false);
    if (v.ok) setVoices(v.voices); else { setVoices(null); setError(v.message); }
    if (m) { if (m.ok) setModels(m.models); else setError((e) => e ?? `Models: ${m.message}`); }
  };
  const forLang = models?.filter((m) => m.languages.includes(lang)) ?? [];

  return (
    <div className="rounded-xl border border-sand bg-white/80 p-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void run(); }}>
        <label className="text-sm font-medium text-navy">Provider
          <select value={provider} onChange={(e) => choose(e.target.value)} className={input}>
            {providers.map((p) => <option key={p.id} value={p.id}>{p.label}{p.configured ? "" : " (no key)"}</option>)}
          </select>
        </label>
        {hasLibrary && <label className="text-sm font-medium text-navy">Search in
          <select value={source} onChange={(e) => setSource(e.target.value as "library" | "account")} className={input}>
            <option value="library">Voice library (male, {lang === "mr" ? "Marathi" : "English"})</option>
            <option value="account">My account&apos;s voices</option>
          </select>
        </label>}
        <label className="min-w-48 flex-1 text-sm font-medium text-navy">Name or keyword
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={lang === "en" ? "e.g. indian, narrator, calm" : "e.g. Dr Joshi"} className={input} />
        </label>
        <button type="submit" disabled={busy} className="rounded-md bg-navy px-3 py-2 text-sm text-cream disabled:opacity-50">{busy ? "Searching…" : "Search"}</button>
        {(presets[provider] ?? []).map((p) => (
          <button key={p} type="button" disabled={busy} onClick={() => { setSearch(p); setSource("library"); void run(p, "library"); }}
            className="rounded-full border border-saffron px-3 py-1 text-sm text-navy hover:bg-parchment">{p}</button>
        ))}
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      {models && (
        <p className="mt-2 text-xs text-muted">
          Models listing {lang === "mr" ? "Marathi" : "English"}: {forLang.length ? forLang.map((m) => m.modelId).join(", ") : "none — Marathi narration may not be supported by this provider's models"}.
        </p>
      )}
      {voices && (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {voices.length === 0 && <li className="text-sm text-muted">No voices found.</li>}
          {voices.map((v) => (
            <li key={v.voiceId} className="rounded-lg border border-sand p-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <strong className="text-navy">{v.name}</strong>
                <span className="text-xs text-muted">{[v.gender, v.age, v.accent, v.language, v.category].filter(Boolean).join(" · ")}</span>
              </div>
              {v.verifiedLanguages.length > 0 && <p className="text-xs text-muted">Verified for: {v.verifiedLanguages.join(", ")}</p>}
              {v.description && <p className="mt-1 line-clamp-2 text-xs">{v.description}</p>}
              {v.previewUrl
                ? <audio controls preload="none" src={v.previewUrl} className="mt-2 w-full" aria-label={`Provider preview of ${v.name}`} />
                : <p className="mt-2 text-xs text-muted">No provider preview.</p>}
              <form action={addCandidate} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="provider" value={provider} /><input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="voice_id" value={v.voiceId} /><input type="hidden" name="voice_name" value={v.name} />
                <input type="hidden" name="library_owner_id" value={v.source === "library" ? v.ownerId ?? "" : ""} />
                <label className="text-xs text-navy">Model
                  {forLang.length ? (
                    <select name="model_id" defaultValue={forLang.some((m) => m.modelId === defaultModel) ? defaultModel : forLang[0].modelId} className={input}>
                      {forLang.map((m) => <option key={m.modelId} value={m.modelId}>{m.name}</option>)}
                    </select>
                  ) : <input name="model_id" defaultValue={defaultModel} className={input} />}
                </label>
                <Submit>Add as candidate</Submit>
              </form>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-muted">Provider previews use the provider&apos;s own sample text. To compare fairly, add candidates and generate Bhagavad Gītā 2.47 samples below — every candidate reads the same text with the same settings.</p>
    </div>
  );
}
