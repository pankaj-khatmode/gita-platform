"use client";
import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { WordMeanings } from "@/components/verse/WordMeanings";
import { AUDIO_KINDS, audioFileIssue, parseWordMeaningsFor, scriptIssue } from "@/lib/admin/validation-core";
import { browserClient } from "@/lib/supabase/browser";
import { registerAudio } from "./actions";

const input = "mt-1 w-full rounded-md border border-sand bg-white px-3 py-2 text-sm";

export function Submit({ children, className = "rounded-md bg-navy px-3 py-1.5 text-sm text-cream hover:bg-royal disabled:opacity-50", confirm }: { children: React.ReactNode; className?: string; confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? "Saving…" : children}
    </button>
  );
}

type Edition = { id: string; title: string; lang: string };
const KIND_LABEL: Record<string, string> = { translation: "Translation", bhavartha: "Bhāvārtha (Marathi)", explanation: "Explanation (English)", lesson: "Practical lesson" };

/** Edition + kind picker with the current text loaded, live script check and a rendered preview. */
export function TranslationEditor({ verseRef, editions, existing, action }: {
  verseRef: string; editions: Edition[]; existing: Record<string, string>; action: (fd: FormData) => Promise<void>;
}) {
  const [edition, setEdition] = useState(editions[0]?.id ?? "");
  const [kind, setKind] = useState("translation");
  const key = `${edition}|${kind}`;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const body = drafts[key] ?? existing[key] ?? "";
  const lang = editions.find((e) => e.id === edition)?.lang ?? "en";
  const issue = body.trim() ? scriptIssue(body, lang) : null;
  if (!editions.length) return <p className="text-sm text-muted">Create an edition first (Editions).</p>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ref" value={verseRef} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-navy">Edition
          <select name="edition_id" value={edition} onChange={(e) => setEdition(e.target.value)} className={input}>
            {editions.map((e) => <option key={e.id} value={e.id}>{e.title} ({e.lang})</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-navy">Layer
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={input}>
            {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium text-navy">Text {existing[key] ? "(editing the current version)" : "(new)"}
        <textarea name="body" required rows={5} lang={lang} value={body} onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })} className={input} />
      </label>
      {issue && <p role="alert" className="text-sm text-red-800">{issue}</p>}
      {body.trim() && (
        <div className="rounded-lg border border-dashed border-gold/60 bg-parchment/40 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
          <p lang={lang} className={lang === "en" && kind === "translation" ? "font-serif text-lg" : lang === "mr" ? "text-lg" : ""}>{body}</p>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Submit>Save draft</Submit>
        <p className="text-xs text-muted">Saving any change returns this layer to “review pending”.</p>
      </div>
    </form>
  );
}

/** Word-by-word editor ("word | English | मराठी" per line) with validation and a preview table. */
export function WordMeaningsEditor({ verseRef, verseIast, editionId, initial, action }: { verseRef: string; verseIast: string[]; editionId: string; initial: string; action: (fd: FormData) => Promise<void> }) {
  const [text, setText] = useState(initial);
  const parsed = useMemo(() => parseWordMeaningsFor(text, verseIast), [text, verseIast]);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="ref" value={verseRef} />
      <input type="hidden" name="edition_id" value={editionId} />
      <label className="block text-sm font-medium text-navy">One word per line: <code>iast word | English meaning | मराठी अर्थ</code>
        <textarea name="words" rows={8} value={text} onChange={(e) => setText(e.target.value)} className={`${input} iast`} />
      </label>
      {parsed.errors.map((e) => <p key={e} role="alert" className="text-sm text-red-800">{e}</p>)}
      {parsed.warnings.map((w) => <p key={w} className="text-sm text-amber-800">⚠ {w}</p>)}
      {parsed.rows.length > 0 && <WordMeanings words={parsed.rows} />}
      <Submit>Save word meanings</Submit>
    </form>
  );
}

/** Uploads directly from the browser to Supabase Storage (the user's session; RLS limits this to editors), then registers it. */
export function AudioUploader({ defaultRef = "", defaultKind = "sanskrit" }: { defaultRef?: string; defaultKind?: string } = {}) {
  const [kind, setKind] = useState<string>(defaultKind);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file") as File | null;
    const db = browserClient();
    if (!db || !file) return;
    const issue = audioFileIssue(file);
    if (issue) { setMsg({ ok: false, text: issue }); return; }
    const ext = (file.name.split(".").pop() ?? "mp3").toLowerCase();
    const where = kind === "chapter" ? `chapters/${Number(fd.get("chapter"))}` : `verses/${String(fd.get("ref")).trim()}`;
    const path = `${where}/${kind}-${Date.now()}.${ext}`;
    setBusy(true);
    setMsg(null);
    const duration = await new Promise<number | undefined>((resolve) => {
      const a = new Audio(URL.createObjectURL(file));
      a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.round(a.duration * 10) / 10 : undefined);
      a.onerror = () => resolve(undefined);
    });
    const up = await db.storage.from("audio").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) { setBusy(false); setMsg({ ok: false, text: up.error.message }); return; }
    const res = await registerAudio({
      ref: String(fd.get("ref") ?? ""), chapter: String(fd.get("chapter") ?? ""), kind, artist: String(fd.get("artist")),
      license: String(fd.get("license")), rights_confirmed: fd.get("rights") === "on" ? "yes" : "", storage_path: path, duration_sec: duration ? String(duration) : "",
    });
    if (!res.ok) await db.storage.from("audio").remove([path]);
    setBusy(false);
    setMsg({ ok: res.ok, text: res.message });
    if (res.ok) { form.reset(); location.reload(); }
  };
  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl border border-sand bg-white/80 p-5 sm:grid-cols-2">
      <label className="text-sm font-medium text-navy">Kind
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={input}>
          {AUDIO_KINDS.map((k) => <option key={k} value={k}>{k.replace("_", " ")}</option>)}
        </select>
      </label>
      {kind === "chapter"
        ? <label className="text-sm font-medium text-navy">Chapter<input name="chapter" type="number" min={1} max={18} required className={input} /></label>
        : <label className="text-sm font-medium text-navy">Verse (e.g. 2.47)<input name="ref" required pattern="\d{1,2}\.\d{1,2}" defaultValue={defaultRef} className={input} /></label>}
      <label className="text-sm font-medium text-navy">Reciter / narrator<input name="artist" required minLength={2} className={input} /></label>
      <label className="text-sm font-medium text-navy">Licence / permission<input name="license" required minLength={3} placeholder="e.g. CC BY 4.0, or written permission from …" className={input} /></label>
      <label className="text-sm font-medium text-navy sm:col-span-2">Audio file (MP3, M4A, OGG, OPUS, WAV, WEBM; max 25 MB)
        <input name="file" type="file" accept="audio/*" required className={input} />
      </label>
      <label className="flex items-start gap-2 text-sm text-navy sm:col-span-2">
        <input name="rights" type="checkbox" required className="mt-1" />
        <span>I made this recording or have the reciter&apos;s written permission to publish it on this website. It is not copied from YouTube or any other site.</span>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className="rounded-md bg-navy px-3 py-1.5 text-sm text-cream disabled:opacity-50">{busy ? "Uploading…" : "Upload recording"}</button>
        {msg && <p role={msg.ok ? "status" : "alert"} className={`text-sm ${msg.ok ? "text-emerald-800" : "text-red-800"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
