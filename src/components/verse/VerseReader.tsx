import Link from "next/link";
import { Suspense } from "react";
import { getAudio, getChapter, getCuration, neighbours, topicsForVerse, verseUrl } from "@/lib/content";
import type { Verse } from "@/lib/content";
import { AudioPlayer } from "@/components/audio/AudioPlayer";
import { VerseActions } from "@/components/user/VerseActions";
import { Badge, DraftBadge, Pending, SectionTitle } from "@/components/ui/Badge";
import { Divider } from "@/components/ui/Motifs";
import { SanskritBlock } from "./SanskritBlock";
import { WordMeanings } from "./WordMeanings";

export function VerseReader({ verse, heading = "h1" }: { verse: Verse; heading?: "h1" | "h2" }) {
  const chapter = getChapter(verse.chapter)!;
  const cur = getCuration(verse.ref);
  const { prev, next } = neighbours(verse.ref);
  const topics = topicsForVerse(verse.ref);
  const H = heading;
  const prevHref = prev ? verseUrl(prev) : undefined;
  const nextHref = next ? verseUrl(next) : undefined;

  return (
    <article className="mx-auto max-w-3xl px-4 py-8" aria-labelledby={`v-${verse.ref}`}>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/chapters" className="hover:underline">Chapters</Link> ›{" "}
        <Link href={`/chapters/${chapter.chapter}`} className="hover:underline">
          {chapter.chapter}. {chapter.nameIast}
        </Link>
      </nav>

      <header className="mb-6">
        <p lang="sa" className="deva text-saffron">{chapter.nameSanskrit} · अध्याय {chapter.chapter}</p>
        <H id={`v-${verse.ref}`} className="font-serif text-3xl text-navy">
          Shloka {verse.ref}
          <span lang="mr" className="ml-3 text-xl text-muted">श्लोक {verse.ref}</span>
        </H>
        <p className="mt-1 text-sm text-muted">Speaker: {verse.speaker.en} · <span lang="mr">वक्ता: {verse.speaker.mr}</span></p>
      </header>

      <section aria-label="Sanskrit text" className="rounded-2xl border border-sand bg-white/80 px-6 py-8 text-center shadow-sm">
        <SanskritBlock verse={verse} />
      </section>

      <div className="mt-6">
        <Suspense fallback={<div className="h-24 rounded-xl border border-sand bg-cream" />}>
          <AudioPlayer refLabel={verse.ref} title={`${chapter.nameIast}`} tracks={getAudio(verse.ref)} prevHref={prevHref} nextHref={nextHref} />
        </Suspense>
      </div>

      <div className="mt-6">
        <VerseActions refLabel={verse.ref} shareText={`${verse.sanskrit.join("\n")}\n— Bhagavad Gītā ${verse.ref}`} />
      </div>

      <Divider className="my-8" />

      <div className="space-y-8">
        <section aria-labelledby="tr-mr" className="space-y-2">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="tr-mr" en="Marathi translation" mr="मराठी अनुवाद" />{cur?.translation.mr && <DraftBadge />}</div>
          {cur?.translation.mr ? <p lang="mr" className="text-lg">{cur.translation.mr}</p>
            : <Pending><span lang="mr">या श्लोकाचा पुनरावलोकित मराठी अनुवाद अद्याप उपलब्ध नाही.</span> A reviewed Marathi translation of this verse has not been published yet.</Pending>}
        </section>

        <section aria-labelledby="tr-en" className="space-y-2">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="tr-en" en="English translation" />{cur?.translation.en && <DraftBadge />}</div>
          {cur?.translation.en ? <p className="font-serif text-lg">{cur.translation.en}</p>
            : <Pending>A properly licensed English translation of this verse has not been published yet. The Sanskrit and transliteration above are verified against the source.</Pending>}
        </section>

        {cur?.bhavarthMr && (
          <section aria-labelledby="bh-mr" className="space-y-2">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="bh-mr" en="Marathi bhāvārtha" mr="भावार्थ" /><DraftBadge /></div>
            <p lang="mr">{cur.bhavarthMr}</p>
          </section>
        )}

        {cur?.explanationEn && (
          <section aria-labelledby="ex-en" className="space-y-2">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="ex-en" en="Explanation" /><DraftBadge /></div>
            <p>{cur.explanationEn}</p>
          </section>
        )}

        {cur?.lesson && (
          <section aria-labelledby="lesson" className="rounded-xl border border-gold/40 bg-parchment/60 p-4">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="lesson" en="Practical lesson" mr="व्यावहारिक शिकवण" /><Badge tone="info">Interpretation</Badge></div>
            <p className="mt-2">{cur.lesson.en}</p>
            <p lang="mr" className="mt-2">{cur.lesson.mr}</p>
          </section>
        )}

        <section aria-labelledby="words" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="words" en="Word-by-word meaning" mr="शब्दार्थ" />{cur?.wordMeanings.length ? <DraftBadge /> : null}</div>
          {cur?.wordMeanings.length ? <WordMeanings words={cur.wordMeanings} />
            : <Pending>Word-by-word meanings for this verse are awaiting a reviewed source.</Pending>}
        </section>

        {topics.length > 0 && (
          <section aria-labelledby="topics" className="space-y-2">
            <SectionTitle id="topics" en="Related topics" mr="संबंधित विषय" />
            <ul className="flex flex-wrap gap-2">
              {topics.map((t) => (
                <li key={t.slug}><Link href={`/topics/${t.slug}`} className="rounded-full border border-sand px-3 py-1 text-sm text-navy hover:bg-parchment">{t.titleEn} · <span lang="mr">{t.titleMr}</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Sources" className="rounded-lg bg-parchment/50 p-3 text-xs text-muted">
          <p>Sanskrit: gita/gita dataset (public domain), source entry {verse.source.sourceRef}; numbering per the 700-verse edition. Transliteration: generated IAST.</p>
          {cur && <p className="mt-1">Translations, bhāvārtha, explanation and word meanings: original platform text (draft) — not taken from any published translation; awaiting review by a qualified editor.</p>}
        </section>
      </div>

      <nav aria-label="Verse navigation" className="mt-10 flex items-center justify-between gap-4 border-t border-sand pt-6">
        {prev ? <Link rel="prev" href={verseUrl(prev)} className="rounded-lg border border-sand px-4 py-2 text-navy hover:bg-parchment">← {prev.ref}</Link> : <span />}
        <Link href={`/chapters/${chapter.chapter}`} className="text-sm text-muted hover:underline">All verses of chapter {chapter.chapter}</Link>
        {next ? <Link rel="next" href={verseUrl(next)} className="rounded-lg border border-sand px-4 py-2 text-navy hover:bg-parchment">{next.ref} →</Link> : <span />}
      </nav>
    </article>
  );
}
