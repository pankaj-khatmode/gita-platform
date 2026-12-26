import Link from "next/link";
import { Suspense } from "react";
import { getAudio, getChapter, getCuration, neighbours, topicsForVerse, verseUrl } from "@/lib/content";
import type { Verse } from "@/lib/content";
import type { PublishedOverlay } from "@/lib/content/published";
import { AudioPlayer } from "@/components/audio/AudioPlayer";
import { VerseActions } from "@/components/user/VerseActions";
import { Badge, DraftBadge, Pending, SectionTitle } from "@/components/ui/Badge";
import { Divider } from "@/components/ui/Motifs";
import { SanskritBlock } from "./SanskritBlock";
import { WordMeanings } from "./WordMeanings";
import { ReportIssue } from "@/components/feedback/ReportIssue";
import { MemorisePanel } from "@/components/learn/MemorisePanel";

/** Reviewed (database) content wins over the version-controlled draft; each layer is labelled with its status. */
function layer<T>(reviewed: T | undefined, draft: T | undefined): { value?: T; reviewed: boolean } {
  return reviewed !== undefined && reviewed !== "" ? { value: reviewed, reviewed: true } : { value: draft, reviewed: false };
}

function StatusBadge({ reviewed, ai = false }: { reviewed: boolean; ai?: boolean }) {
  return reviewed ? <Badge tone="ok">Reviewed</Badge> : <DraftBadge ai={ai} />;
}

export function VerseReader({ verse, heading = "h1", published = null }: { verse: Verse; heading?: "h1" | "h2"; published?: PublishedOverlay | null }) {
  const chapter = getChapter(verse.chapter)!;
  const cur = getCuration(verse.ref);
  const pub = published;
  const isAi = cur?.origin === "ai_draft";
  const trMr = layer(pub?.translation.mr, cur?.translation.mr);
  const trEn = layer(pub?.translation.en, cur?.translation.en);
  const bhav = layer(pub?.bhavarthMr, cur?.bhavarthMr);
  const expl = layer(pub?.explanationEn, cur?.explanationEn);
  const lesson = layer(pub?.lesson, cur?.lesson);
  const words = layer(pub?.wordMeanings.length ? pub.wordMeanings : undefined, cur?.wordMeanings.length ? cur.wordMeanings : undefined);
  const tracks = [...(pub?.audio ?? []), ...getAudio(verse.ref).filter((t) => !pub?.audio.some((p) => p.kind === t.kind))];
  const usesDraft = [trMr, trEn, bhav, expl, lesson, words].some((l) => l.value && !l.reviewed);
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
          <AudioPlayer refLabel={verse.ref} title={`${chapter.nameIast}`} tracks={tracks} prevHref={prevHref} nextHref={nextHref} />
        </Suspense>
      </div>

      <div className="mt-6">
        <VerseActions refLabel={verse.ref} shareText={`${verse.sanskrit.join("\n")}\n— Bhagavad Gītā ${verse.ref}`} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link href={`/ask?q=${encodeURIComponent(`What does Bhagavad Gita ${verse.ref} teach, and how can I apply it today?`)}`}
          className="rounded-full border border-saffron px-4 py-1.5 text-sm text-navy hover:bg-parchment">
          Ask about this verse <span lang="mr" className="text-muted">· या श्लोकाबद्दल विचारा</span>
        </Link>
        <Link href={`/learn/words/${verse.chapter}`} className="rounded-full border border-sand px-4 py-1.5 text-sm text-navy hover:bg-parchment">
          Chapter {verse.chapter} word cards
        </Link>
      </div>

      <div className="mt-4"><MemorisePanel sanskrit={verse.sanskrit} iast={verse.iast} /></div>

      <Divider className="my-8" />

      <div className="space-y-8">
        <section aria-labelledby="tr-mr" className="space-y-2">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="tr-mr" en="Marathi translation" mr="मराठी अनुवाद" />{trMr.value && <StatusBadge ai={isAi} reviewed={trMr.reviewed} />}</div>
          {trMr.value ? <p lang="mr" className="text-lg">{trMr.value}</p>
            : <Pending><span lang="mr">या श्लोकाचा पुनरावलोकित मराठी अनुवाद अद्याप उपलब्ध नाही.</span> A reviewed Marathi translation of this verse has not been published yet.</Pending>}
        </section>

        <section aria-labelledby="tr-en" className="space-y-2">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="tr-en" en="English translation" />{trEn.value && <StatusBadge ai={isAi} reviewed={trEn.reviewed} />}</div>
          {trEn.value ? <p className="font-serif text-lg">{trEn.value}</p>
            : <Pending>A properly licensed English translation of this verse has not been published yet. The Sanskrit and transliteration above are verified against the source.</Pending>}
        </section>

        {bhav.value && (
          <section aria-labelledby="bh-mr" className="space-y-2">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="bh-mr" en="Marathi bhāvārtha" mr="भावार्थ" /><StatusBadge ai={isAi} reviewed={bhav.reviewed} /></div>
            <p lang="mr">{bhav.value}</p>
          </section>
        )}

        {expl.value && (
          <section aria-labelledby="ex-en" className="space-y-2">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="ex-en" en="Explanation" /><StatusBadge ai={isAi} reviewed={expl.reviewed} /></div>
            <p>{expl.value}</p>
          </section>
        )}

        {lesson.value && (
          <section aria-labelledby="lesson" className="rounded-xl border border-gold/40 bg-parchment/60 p-4">
            <div className="flex flex-wrap items-center gap-2"><SectionTitle id="lesson" en="Practical lesson" mr="व्यावहारिक शिकवण" /><Badge tone="info">Interpretation</Badge></div>
            {lesson.value.en && <p className="mt-2">{lesson.value.en}</p>}
            {lesson.value.mr && <p lang="mr" className="mt-2">{lesson.value.mr}</p>}
          </section>
        )}

        <section aria-labelledby="words" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2"><SectionTitle id="words" en="Word-by-word meaning" mr="शब्दार्थ" />{words.value && <StatusBadge ai={isAi} reviewed={words.reviewed} />}</div>
          {words.value ? <WordMeanings words={words.value} />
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
          {pub?.attributions.map((a) => (
            <p key={a.id} className="mt-1">Reviewed text: {a.title} — {a.author}. {a.license}.</p>
          ))}
          {usesDraft && (isAi
            ? <p className="mt-1">Items marked “AI-assisted draft”: translated directly from the Sanskrit above with AI assistance — not copied from any published translation. They have not yet been checked by a Sanskrit scholar and may contain errors; please rely on the Sanskrit text.</p>
            : <p className="mt-1">Items marked draft: original platform text — not taken from any published translation; awaiting review by a qualified editor.</p>)}
        </section>

        <ReportIssue refLabel={verse.ref} page={verseUrl(verse)} />
      </div>

      <nav aria-label="Verse navigation" className="mt-10 flex items-center justify-between gap-4 border-t border-sand pt-6">
        {prev ? <Link rel="prev" href={verseUrl(prev)} className="rounded-lg border border-sand px-4 py-2 text-navy hover:bg-parchment">← {prev.ref}</Link> : <span />}
        <Link href={`/chapters/${chapter.chapter}`} className="text-sm text-muted hover:underline">All verses of chapter {chapter.chapter}</Link>
        {next ? <Link rel="next" href={verseUrl(next)} className="rounded-lg border border-sand px-4 py-2 text-navy hover:bg-parchment">{next.ref} →</Link> : <span />}
      </nav>
    </article>
  );
}
