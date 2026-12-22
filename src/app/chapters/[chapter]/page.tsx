import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ARNOLD_EDITION, CHAPTERS, getArnoldChapter, getAudio, getChapter } from "@/lib/content";
import { ChapterTranslation } from "@/components/verse/ChapterTranslation";
import { getChapterOverride } from "@/lib/content/published";
import { VerseListItem } from "@/components/verse/VerseListItem";
import { SanskritBlock } from "@/components/verse/SanskritBlock";
import { Badge, DraftBadge } from "@/components/ui/Badge";
import { ChapterProgressBadge } from "@/components/user/ChapterProgressBadge";

export function generateStaticParams() {
  return CHAPTERS.map((c) => ({ chapter: String(c.chapter) }));
}

export async function generateMetadata({ params }: PageProps<"/chapters/[chapter]">): Promise<Metadata> {
  const c = getChapter(Number((await params).chapter));
  if (!c) return {};
  return { title: `Chapter ${c.chapter}: ${c.nameIast} — ${c.titleEnglish}`, description: c.summaryEn };
}

export default async function ChapterPage({ params }: PageProps<"/chapters/[chapter]">) {
  const c = getChapter(Number((await params).chapter));
  if (!c) notFound();
  const arnold = getArnoldChapter(c.chapter);
  const reviewed = await getChapterOverride(c.chapter);
  const summaryEn = reviewed?.summaryEn ?? c.summaryEn;
  const summaryMr = reviewed?.summaryMr ?? c.summaryMr;
  const firstAudio = getAudio(`${c.chapter}.1`);
  const listen = [
    { kind: "marathi", label: "ऐका: मराठी", lang: "mr" },
    { kind: "english", label: "Listen: English", lang: undefined },
  ].filter((l) => firstAudio.some((t) => t.kind === l.kind));
  const badge = (isReviewed: boolean) => (isReviewed ? <Badge tone="ok">Reviewed</Badge> : <DraftBadge />);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/chapters" className="hover:underline">Chapters</Link> › {c.chapter}</nav>
      <header className="mt-3">
        <p className="text-sm font-semibold uppercase tracking-wide text-saffron">Chapter {c.chapter} · <span lang="mr">अध्याय {c.chapter}</span></p>
        <h1 lang="sa" className="deva mt-1 text-4xl text-navy">{c.nameSanskrit}</h1>
        <p className="iast text-lg text-muted">{c.nameIast}</p>
        <p className="mt-2 font-serif text-2xl text-navy">{c.titleEnglish}</p>
        <p lang="mr" className="text-lg text-muted">{c.titleMarathi}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge>{c.verseCount} verses</Badge>
          <ChapterProgressBadge chapter={c.chapter} total={c.verseCount} />
          <Link href={`/chapters/${c.chapter}/1`} className="rounded-md bg-saffron px-4 py-1.5 text-sm text-white">Start reading</Link>
          {listen.map((l) => (
            <Link key={l.kind} lang={l.lang} href={`/chapters/${c.chapter}/1?kind=${l.kind}&continuous=1&autoplay=1`} className="rounded-md border border-saffron px-4 py-1.5 text-sm text-navy" title="Plays every verse of the chapter in order">
              ▶ {l.label}
            </Link>
          ))}
          <Link href={`/learn?chapter=${c.chapter}`} className="rounded-md border border-sand px-4 py-1.5 text-sm text-navy">Chapter quiz</Link>
        </div>
      </header>

      <section className="mt-8 grid gap-6 md:grid-cols-2" aria-label="Chapter summary">
        <div className="rounded-xl border border-sand bg-white/70 p-5">
          <div className="mb-2 flex items-center gap-2"><h2 className="font-serif text-lg text-navy">Summary</h2>{badge(Boolean(reviewed?.summaryEn))}</div>
          <p>{summaryEn}</p>
        </div>
        <div className="rounded-xl border border-sand bg-white/70 p-5">
          <div className="mb-2 flex items-center gap-2"><h2 lang="mr" className="text-lg text-navy">सारांश</h2>{badge(Boolean(reviewed?.summaryMr))}</div>
          <p lang="mr">{summaryMr}</p>
        </div>
      </section>

      {c.supplementary && (
        <aside className="mt-8 rounded-xl border border-dashed border-gold/60 bg-parchment/50 p-5" aria-label="Supplementary verse">
          <p className="mb-2 text-sm font-semibold text-navy">Supplementary verse (13.0) — not counted in the 700</p>
          <SanskritBlock verse={c.supplementary} size="sm" />
          <p className="mt-2 text-xs text-muted">{c.supplementary.note}</p>
        </aside>
      )}

      <h2 className="mt-10 font-serif text-2xl text-navy">Verses <span lang="mr" className="text-lg text-muted">· श्लोक</span></h2>
      <ol className="mt-4 grid gap-3">
        {c.verses.map((v) => <VerseListItem key={v.ref} verse={v} />)}
      </ol>

      {arnold && <ChapterTranslation data={arnold} edition={ARNOLD_EDITION} />}
    </div>
  );
}
