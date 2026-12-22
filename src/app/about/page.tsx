import type { Metadata } from "next";
import { AI_DRAFT_REFS, CURATED_REFS, SOURCES } from "@/lib/content";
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
          <summary className="cursor-pointer">Typographical corrections to the source ({base.corrections.length})</summary>
          <p className="mt-2">The source file contains a few typing errors (for example a vowel sign placed before the wrong letter, or a dropped ॐ in 17.23). Each correction is listed here and applied by the import script, which fails if the source changes.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">{base.corrections.map((c: string) => <li key={c}>{c}</li>)}</ul>
        </details>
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
          platform, and its status is always visible. {CURATED_REFS.length} verses carry original study notes written for this platform (Marathi and English
          translation, bhāvārtha, explanation, word meanings), marked “editorial review pending”. The other {AI_DRAFT_REFS.length} verses have
          English and Marathi translations and word-by-word meanings drafted with AI assistance directly from the Sanskrit shown on the page, labelled
          “AI-assisted draft · review pending”. Every word in those word lists is checked automatically against the Sanskrit of its verse, but the
          drafts have not yet been reviewed by a scholar: please treat them as a study aid and consult a traditional commentary for anything that matters. Every chapter can also be read in full in Sir Edwin Arnold&apos;s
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
        <p>
          Sanskrit recitation is published only as a human recording by an identified reciter, with the reciter&apos;s permission.
          The Marathi and English translations are read by an AI voice: Indic Parler-TTS, an open-source speech model by AI4Bharat
          (IIT Madras), released under the Apache-2.0 licence. Each clip is labelled &ldquo;AI narration&rdquo; in the player and was
          checked automatically before publication (speaking rate, silence, and a speech-recognition comparison with the written
          text); clips that failed these checks are not published. AI voices are never used for Sanskrit.
          Until a verse&apos;s audio has been published, the page says that it is being prepared.
        </p>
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
