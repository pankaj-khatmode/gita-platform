import type { Metadata } from "next";
import { CURATED_REFS, SOURCES } from "@/lib/content";
import editions from "../../../content/editions.json";

export const metadata: Metadata = { title: "Sources, licences and policies" };

export default function AboutPage() {
  const base = SOURCES.baseText;
  return (
    <div className="mx-auto max-w-3xl space-y-10 px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">About this platform</h1>

      <section id="sources" className="space-y-3">
        <h2 className="font-serif text-2xl text-navy">Sanskrit text and numbering</h2>
        <p>Base text: <a className="underline" href={base.url}>{base.name}</a> — {base.license}.</p>
        <p>Numbering: {base.numbering}</p>
        <p>Transliteration: IAST, generated automatically from the Devanagari with {SOURCES.transliteration.tool}, so it always matches the Sanskrit exactly.</p>
        <p>Orthographic normalisations applied on import: {base.normalizations.join("; ")}.</p>
        <details className="rounded-lg border border-sand bg-white/70 p-3 text-sm">
          <summary className="cursor-pointer">Pinned source files and checksums</summary>
          <ul className="mt-2 space-y-1 break-all">{Object.entries(base.files).map(([u, f]) => <li key={u}>{u}<br /><code>sha256 {(f as { sha256: string }).sha256}</code></li>)}</ul>
          <p className="mt-2">Imported {base.imported}. {base.notImported}</p>
        </details>
        <p>Automated checks run on every build: 18 chapters, exactly 700 verses, contiguous numbering, every verse transliterated, every topic reference verified against the text.</p>
      </section>

      <section id="translations" className="space-y-3">
        <h2 className="font-serif text-2xl text-navy">Translations and explanations</h2>
        <p>
          We do not copy published translations. A translation edition is shown only when it is public domain, licensed, or original to this
          platform, and its status is always visible. Currently {CURATED_REFS.length} verses carry original draft study notes (Marathi and English
          translation, bhāvārtha, explanation, word meanings) marked “editorial review pending”. For other verses the page shows the verified Sanskrit
          and says plainly that a translation is not yet available. Every chapter can also be read in full in Sir Edwin Arnold&apos;s
          public-domain poetic translation <em>The Song Celestial</em> (1885, from Project Gutenberg eBook #2388); because it is a free verse
          rendering, it is shown per chapter and never attached to an individual shloka. Translations added through the editorial dashboard
          appear only after a second person has reviewed them, with the edition and licence named on the page.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {editions.editions.map((e) => <li key={e.id}><strong>{e.title}</strong> — {e.license} ({e.reviewStatus})</li>)}
          {editions.candidates.map((e) => <li key={e.id}>{e.title} — {e.licenseStatus.replace("_", " ")}; not yet imported: {e.note}</li>)}
        </ul>
      </section>

      <section id="audio" className="space-y-3">
        <h2 className="font-serif text-2xl text-navy">Audio</h2>
        <p>Only recordings by identified reciters with a clear licence are published. Where none exists, the page says so — we never generate or simulate a recitation.</p>
      </section>

      <section id="ai" className="space-y-3">
        <h2 className="font-serif text-2xl text-navy">How “Ask Bhagavad Gītā” works</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Your question is matched against the verified database (verse references, topics, Sanskrit and transliteration).</li>
          <li>Only those verses are given to the AI model (Anthropic Claude), with instructions to cite nothing else.</li>
          <li>Every citation in the reply is checked against that list on the server; anything else is removed.</li>
          <li>The Sanskrit you see is always taken from the database, never from the model.</li>
          <li>Explanations and practical advice are labelled “AI interpretation”. They are not scripture and not religious authority.</li>
        </ol>
        <p className="text-sm text-muted">Questions may be logged (without your name) to monitor quality and abuse. Do not include personal details.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl text-navy">Privacy</h2>
        <p>Guests’ bookmarks, notes and history stay in their own browser. Signed-in users’ data is stored in a database protected by row-level security: no other user can read or change it.</p>
      </section>
    </div>
  );
}
