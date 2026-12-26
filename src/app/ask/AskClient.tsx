"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { userActions } from "@/lib/user-store";

type VersePayload = {
  ref: string; chapter: number; verse: number; speaker: string; sanskrit: string[]; iast: string[];
  translation: { en?: string; mr?: string; status: string } | null;
};
type Citation = { ref: string; relevance: string; meaningEn: string; meaningMr: string };
type AskResponse = {
  mode: "ai" | "retrieval_only";
  notice: string | null;
  answer: null | {
    language: "en" | "mr"; understanding: string; citations: Citation[]; explanation: string;
    examples: string[]; application: string[]; noVerifiedVerse: boolean; caveat: string | null;
  };
  verses: Record<string, VersePayload>;
  related: { ref: string; reasons: string[] }[];
  droppedRefs: string[];
  error?: string;
};

const EXAMPLES = [
  "How can I control overthinking?",
  "How do I manage anger?",
  "What is Karma Yoga?",
  "What does Krishna teach about failure?",
  "How can I focus on studies?",
  "What is the meaning of the soul?",
  "मनातील भीती कशी दूर करावी?",
  "रागावर नियंत्रण कसे ठेवावे?",
];

function VerseBox({ v, citation }: { v: VersePayload; citation?: Citation }) {
  return (
    <div className="rounded-xl border border-sand bg-white/80 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/chapters/${v.chapter}/${v.verse}`} className="font-serif text-lg font-semibold text-saffron hover:underline">Bhagavad Gītā {v.ref}</Link>
        <Badge tone="ok">Verified Sanskrit text</Badge>
      </div>
      <p lang="sa" className="deva mt-3 text-lg text-navy">{v.sanskrit.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      <p className="iast mt-1 text-sm text-muted">{v.iast.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
      {v.translation?.en && (
        <div className="mt-3 text-sm">
          <p className="text-xs font-semibold uppercase text-muted">Platform translation <Badge tone="draft">draft</Badge></p>
          <p className="mt-1">{v.translation.en}</p>
          {v.translation.mr && <p lang="mr" className="mt-1">{v.translation.mr}</p>}
        </div>
      )}
      {citation && (
        <div className="mt-3 rounded-lg bg-indigo-50/60 p-3 text-sm">
          <p className="text-xs font-semibold uppercase text-indigo-900">AI-generated meaning (not a vetted translation)</p>
          <p className="mt-1">{citation.meaningEn}</p>
          <p lang="mr" className="mt-1">{citation.meaningMr}</p>
          <p className="mt-2 text-muted"><span className="font-medium">Why it is relevant:</span> {citation.relevance}</p>
        </div>
      )}
    </div>
  );
}

export function AskClient() {
  const prefill = useSearchParams().get("q")?.slice(0, 1000) ?? "";
  const [q, setQ] = useState(prefill);
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<AskResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(question: string) {
    setLoading(true); setError(null); setRes(null); setSaved(false);
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }) });
      const data = (await r.json()) as AskResponse;
      if (!r.ok) setError(data.error ?? "Something went wrong.");
      else setRes(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const a = res?.answer;
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 3) submit(q.trim()); }} className="space-y-3">
        <label htmlFor="question" className="block font-medium text-navy">Your question <span lang="mr" className="text-muted">· तुमचा प्रश्न (मराठी किंवा English)</span></label>
        <textarea id="question" value={q} onChange={(e) => setQ(e.target.value)} rows={3} maxLength={1000}
          className="w-full rounded-xl border border-sand bg-white p-3 text-lg" placeholder="e.g. How do I deal with fear of failure?" />
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={loading || q.trim().length < 3} className="rounded-md bg-saffron px-5 py-2 font-medium text-white disabled:opacity-50">
            {loading ? "Searching the Gītā…" : "Ask"}
          </button>
          <span className="text-xs text-muted">Answers cite only verses from the verified database.</span>
        </div>
      </form>

      <div className="mt-4 flex flex-wrap gap-2" aria-label="Example questions">
        {EXAMPLES.map((e) => (
          <button key={e} type="button" onClick={() => { setQ(e); submit(e); }} className="rounded-full border border-sand bg-white/70 px-3 py-1 text-sm text-navy hover:border-gold">{e}</button>
        ))}
      </div>

      <div aria-live="polite" className="mt-8 space-y-6">
        {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-red-900">{error}</p>}
        {res?.notice && <p className="rounded-lg border border-sand bg-parchment/60 p-3 text-sm">{res.notice}</p>}

        {a && (
          <>
            <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="ai">AI interpretation</Badge><span className="text-xs text-muted">Generated by an AI model from the verses below. Not scripture; not a religious authority.</span></div>
              <p className="mt-3 font-medium text-navy">{a.understanding}</p>
              {a.noVerifiedVerse && <p className="mt-2 text-sm">No verse in our verified database clearly addresses this question, so no scripture is cited.</p>}
              {a.caveat && <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">{a.caveat}</p>}
            </section>
            {a.citations.map((c) => res!.verses[c.ref] && <VerseBox key={c.ref} v={res!.verses[c.ref]} citation={c} />)}
            <section className="rounded-xl border border-indigo-200 bg-white/80 p-5">
              <Badge tone="ai">AI interpretation</Badge>
              <h2 className="mt-2 font-serif text-xl text-navy">Explanation</h2>
              <p className="mt-1 whitespace-pre-wrap">{a.explanation}</p>
              {a.examples.length > 0 && (<><h3 className="mt-4 font-serif text-lg text-navy">Examples</h3><ul className="mt-1 list-disc pl-5">{a.examples.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
              {a.application.length > 0 && (<><h3 className="mt-4 font-serif text-lg text-navy">Applying it in daily life</h3><ol className="mt-1 list-decimal pl-5">{a.application.map((x, i) => <li key={i}>{x}</li>)}</ol></>)}
              <button type="button" disabled={saved} onClick={() => { userActions.saveAnswer({ question: q, refs: a.citations.map((c) => c.ref), summary: a.understanding + "\n\n" + a.explanation }); setSaved(true); }}
                className="mt-4 rounded-md border border-sand px-3 py-1.5 text-sm text-navy disabled:opacity-60">{saved ? "Saved to My Journey" : "Save this answer"}</button>
            </section>
          </>
        )}

        {res && res.mode === "retrieval_only" && Object.values(res.verses).map((v) => <VerseBox key={v.ref} v={v} />)}

        {res && res.related.length > 0 && (
          <section>
            <h2 className="font-serif text-lg text-navy">Other related verses</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {res.related.map((r) => <li key={r.ref}><Link href={`/chapters/${r.ref.replace(".", "/")}`} className="rounded-full border border-sand px-3 py-1 text-sm">{r.ref}</Link></li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
