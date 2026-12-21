import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { narrationText } from "@/lib/audio/narration";
import { listProviders } from "@/lib/audio/providers";
import { KIND_LABEL, NARRATION_KINDS, type NarrationKind, type NarrationLang } from "@/lib/audio/types";
import { normalizeSettings } from "@/lib/audio/voice-input";
import { getVerseByRef as findVerse } from "@/lib/content";
import { AudioUploader, Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, Status, btnDanger, btnGhost, gate, input, when } from "../_ui";
import { VoiceFinder } from "./_finder";
import { decideVoice, deleteCandidate, generateSample, updateCandidate } from "./actions";

export const metadata: Metadata = { title: "Voice audition", robots: { index: false } };

const REF = "2.47";
const LANGS: { lang: NarrationLang; title: string; wanted: string; presets: Record<string, string[]> }[] = [
  { lang: "mr", title: "Marathi narration", wanted: "Male · deep, warm, mature · authentic Marathi pronunciation (no Hindi influence) · peaceful devotional delivery", presets: { elevenlabs: ["Dr Joshi", "Sharad"], azure: ["Manohar"] } },
  { lang: "en", title: "English narration", wanted: "Male · deep, calm, warm · natural Indian English · audiobook narration, expressive but not theatrical", presets: { elevenlabs: ["Indian", "Narrator"], azure: [] } },
];

type Profile = {
  id: number; lang: NarrationLang; provider: string; voice_id: string; voice_name: string; model_id: string; settings: unknown;
  status: "candidate" | "approved" | "rejected"; notes: string | null; created_at: string; decided_at: string | null;
};
type Sample = { id: number; profile_id: number; ref: string; kind: NarrationKind; storage_path: string; characters: number | null; created_at: string };
type Human = { id: number; kind: string; artist: string; license: string; storage_path: string; status: string; created_at: string };

const statusTone = { approved: "border-emerald-400 bg-emerald-50/60", rejected: "border-red-200 opacity-70", candidate: "border-sand bg-white/80" };

async function Voices({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const db = ctx.db;
  const providers = listProviders();
  const [{ data: profileRows }, { data: sampleRows }, { data: verseRow }] = await Promise.all([
    db.from("voice_profiles").select("*").order("status").order("created_at"),
    db.from("voice_samples").select("*").eq("ref", REF).order("created_at", { ascending: false }),
    db.from("verses").select("id").eq("chapter", 2).eq("verse", 47).maybeSingle(),
  ]);
  const profiles = (profileRows ?? []) as Profile[];
  const samples = (sampleRows ?? []) as Sample[];
  const { data: humanRows } = verseRow
    ? await db.from("audio_files").select("id, kind, artist, license, storage_path, status, created_at").eq("verse_id", verseRow.id).eq("origin", "human").in("kind", ["sanskrit", "sanskrit_slow"]).order("created_at", { ascending: false })
    : { data: [] };
  const human = (humanRows ?? []) as Human[];
  const signed = samples.length ? (await db.storage.from("voice-auditions").createSignedUrls(samples.map((s) => s.storage_path), 3600)).data ?? [] : [];
  const urlOf = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const publicUrl = (p: string) => db.storage.from("audio").getPublicUrl(p).data.publicUrl;
  const verse = findVerse(REF);

  return (
    <>
      <Flash searchParams={searchParams} />
      <section className="rounded-xl border border-sand bg-parchment/60 p-5">
        <h2 className="font-serif text-xl text-navy">How this works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          <li>Find voices and add the promising ones as candidates.</li>
          <li>Generate the Bhagavad Gītā {REF} samples. Every candidate reads the same text with the same settings, so you hear only the voice.</li>
          <li>Approve one Marathi and one English voice. Sanskrit is always a human recording, uploaded below.</li>
          <li>Nothing is generated for the other verses until you start a pilot batch after approval.</li>
        </ol>
        <ul className="mt-3 space-y-1 text-sm">
          {providers.map((p) => (
            <li key={p.id}><strong>{p.label}</strong>: {p.configured ? "API key configured on the server" : <span className="text-red-800">not configured — set <code>{p.id === "azure" ? "AZURE_SPEECH_KEY and AZURE_SPEECH_REGION" : "ELEVENLABS_API_KEY"}</code> in the server environment (never in client code)</span>}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Azure: the free F0 tier includes about 0.5 million neural characters a month; only speed applies (the other sliders are ElevenLabs-only).
          Rights: the ElevenLabs free plan does not allow commercial use of generated audio; a paid plan (Starter or above) includes a commercial licence.
          Check your plan&apos;s current terms before approving a voice. Shared-library voices may carry their owner&apos;s own terms — read them on the voice&apos;s page.
        </p>
      </section>

      {LANGS.map(({ lang, title, wanted, presets }) => {
        const mine = profiles.filter((p) => p.lang === lang);
        const kinds = NARRATION_KINDS.filter((k) => (lang === "mr" ? k.startsWith("marathi") : k.startsWith("english")));
        return (
          <section key={lang} id={lang} className="mt-10 space-y-4">
            <div>
              <h2 className="font-serif text-2xl text-navy">{title}</h2>
              <p className="text-sm text-muted">Wanted: {wanted}</p>
            </div>
            <details className="rounded-lg border border-sand bg-white/70 p-3 text-sm">
              <summary className="cursor-pointer text-navy">Text read in the samples ({REF})</summary>
              {kinds.map((k) => <p key={k} className="mt-2"><strong>{KIND_LABEL[k]}:</strong> {narrationText(REF, k) ?? "—"}</p>)}
            </details>
            <VoiceFinder lang={lang} providers={providers} presets={presets} />
            <h3 className="font-serif text-lg text-navy">Candidates ({mine.length})</h3>
            {mine.length === 0 && <p className="text-sm text-muted">No candidates yet. Search above and add some.</p>}
            <div className="grid gap-4 lg:grid-cols-2">
              {mine.map((p) => {
                const s = normalizeSettings(p.settings);
                return (
                  <article key={p.id} id={`voice-${p.id}`} className={`rounded-xl border p-4 ${statusTone[p.status]}`}>
                    <header className="flex flex-wrap items-center gap-2">
                      <strong className="text-lg text-navy">{p.voice_name}</strong>
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${p.status === "approved" ? "border-emerald-400 text-emerald-900" : p.status === "rejected" ? "border-red-300 text-red-900" : "border-sand text-muted"}`}>{p.status}</span>
                      <span className="text-xs text-muted">{p.provider} · {p.model_id} · <code>{p.voice_id}</code></span>
                    </header>
                    <ul className="mt-3 space-y-2">
                      {kinds.map((k) => {
                        const latest = samples.find((x) => x.profile_id === p.id && x.kind === k);
                        const url = latest && urlOf.get(latest.storage_path);
                        return (
                          <li key={k} className="flex flex-wrap items-center gap-2">
                            <span className="w-44 text-sm">{KIND_LABEL[k]}</span>
                            {url ? <audio controls preload="none" src={url} className="min-w-56 flex-1" /> : <span className="flex-1 text-xs text-muted">No sample yet</span>}
                            <form action={generateSample}>
                              <input type="hidden" name="profile_id" value={p.id} /><input type="hidden" name="ref" value={REF} /><input type="hidden" name="kind" value={k} />
                              <Submit className={btnGhost}>{latest ? "Regenerate" : "Generate"}</Submit>
                            </form>
                          </li>
                        );
                      })}
                    </ul>
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer text-navy">Voice settings</summary>
                      <form action={updateCandidate} className="mt-2 grid grid-cols-2 gap-2">
                        <input type="hidden" name="profile_id" value={p.id} />
                        <label className="text-xs">Model<input name="model_id" defaultValue={p.model_id} className={input} disabled={p.status === "approved"} /></label>
                        <label className="text-xs">Speed (0.7–1.2)<input name="speed" type="number" step="0.01" min="0.7" max="1.2" defaultValue={s.speed} className={input} /></label>
                        <label className="text-xs">Stability (0–1)<input name="stability" type="number" step="0.05" min="0" max="1" defaultValue={s.stability} className={input} /></label>
                        <label className="text-xs">Similarity (0–1)<input name="similarityBoost" type="number" step="0.05" min="0" max="1" defaultValue={s.similarityBoost} className={input} /></label>
                        <label className="text-xs">Style (0–1, keep low)<input name="style" type="number" step="0.05" min="0" max="1" defaultValue={s.style} className={input} /></label>
                        <label className="flex items-center gap-2 text-xs"><input name="speakerBoost" type="checkbox" defaultChecked={s.speakerBoost} /> Speaker boost</label>
                        <div className="col-span-2">{p.status === "approved" ? <p className="text-xs text-muted">Approved voices are locked.</p> : <Submit>Save settings</Submit>}</div>
                      </form>
                    </details>
                    <form action={decideVoice} className="mt-3 space-y-2 border-t border-sand pt-3 text-sm">
                      <input type="hidden" name="profile_id" value={p.id} />
                      <label className="block text-xs">Notes (pronunciation, tone…)<textarea name="notes" defaultValue={p.notes ?? ""} rows={2} className={input} /></label>
                      {p.status !== "approved" && (
                        <>
                          <label className="flex items-start gap-2 text-xs"><input type="checkbox" name="commercial_rights" className="mt-0.5" /> My provider plan grants commercial use of audio generated with this voice.</label>
                          <label className="flex items-start gap-2 text-xs"><input type="checkbox" name="replace_approved" className="mt-0.5" /> If another voice is approved for this language, replace it (its existing recordings stay).</label>
                        </>
                      )}
                      <div className="flex flex-wrap gap-2">
                        {p.status !== "approved" && <button name="decision" value="approved" className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white">Approve voice</button>}
                        {p.status !== "rejected" && <button name="decision" value="rejected" className={btnDanger}>Reject</button>}
                        {p.status !== "candidate" && <button name="decision" value="candidate" className={btnGhost}>Back to candidate</button>}
                      </div>
                      {p.decided_at && <p className="text-xs text-muted">Decision recorded {when(p.decided_at)}</p>}
                    </form>
                    {p.status !== "approved" && (
                      <form action={deleteCandidate} className="mt-2">
                        <input type="hidden" name="profile_id" value={p.id} />
                        <Submit className="text-xs text-red-800 underline" confirm={`Remove ${p.voice_name} and its samples?`}>Remove candidate</Submit>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      <section id="sa" className="mt-10 space-y-4">
        <div>
          <h2 className="font-serif text-2xl text-navy">Sanskrit recitation — human recordings only</h2>
          <p className="text-sm text-muted">Traditional chanting by a Sanskrit scholar or trained reciter, one file per shloka. AI speech is never used for Sanskrit; the database rejects it.</p>
        </div>
        {verse && <p className="deva text-xl leading-loose text-navy" lang="sa">{verse.sanskrit.map((l: string) => <span key={l} className="block">{l}</span>)}</p>}
        {human.length === 0 && <p className="text-sm text-muted">No Sanskrit recording of {REF} yet.</p>}
        <ul className="space-y-2">
          {human.map((h) => (
            <li key={h.id} className="rounded-lg border border-sand bg-white/80 p-3 text-sm">
              <div className="flex flex-wrap gap-3"><strong>{h.kind.replace("_", " ")}</strong><span>{h.artist}</span><span className="text-muted">{h.license}</span><Status status={h.status} /><span className="text-xs text-muted">{when(h.created_at)}</span></div>
              <audio controls preload="none" src={publicUrl(h.storage_path)} className="mt-2 w-full" />
            </li>
          ))}
        </ul>
        <AudioUploader defaultRef={REF} defaultKind="sanskrit" />
        <p className="text-xs text-muted">A reviewer verifies each recording under Audio before it plays on the site.</p>
      </section>
    </>
  );
}

export default function VoicesPage(props: PageProps<"/admin/voices">) {
  return (
    <div>
      <PageTitle sub="Audition AI narration voices for Marathi and English, and collect human Sanskrit recordings. Administrators only.">Voice audition</PageTitle>
      <Suspense fallback={<AdminLoading />}><Voices searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
