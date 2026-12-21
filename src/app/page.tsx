import Link from "next/link";
import { Suspense } from "react";
import { ALL_VERSES, CHAPTERS, TOPICS, verseUrl } from "@/lib/content";
import { dailyVerseIndex } from "@/lib/daily";
import { todayKey } from "@/lib/today";
import { ChapterCard } from "@/components/ChapterCard";
import { ChariotScene, Divider } from "@/components/ui/Motifs";
import { SanskritBlock } from "@/components/verse/SanskritBlock";

async function DailyTeaser() {
  const key = await todayKey();
  const v = ALL_VERSES[dailyVerseIndex(key)];
  return (
    <div className="rounded-2xl border border-gold/40 bg-white/80 p-6 shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wide text-saffron">Verse of the day · <span lang="mr">आजचा श्लोक</span></p>
      <p className="mt-1 text-sm text-muted">{key} · Shloka {v.ref}</p>
      <div className="mt-4"><SanskritBlock verse={v} size="sm" /></div>
      <div className="mt-4 flex gap-3">
        <Link href="/daily" className="rounded-md bg-navy px-4 py-2 text-sm text-cream">Study today’s verse</Link>
        <Link href={verseUrl(v)} className="rounded-md border border-sand px-4 py-2 text-sm text-navy">Open {v.ref}</Link>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <section className="border-b border-sand bg-gradient-to-b from-parchment/70 to-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2">
          <div>
            <p lang="sa" className="deva text-lg text-saffron">॥ श्रीमद्भगवद्गीता ॥</p>
            <h1 className="mt-2 font-serif text-4xl leading-tight text-navy md:text-5xl">Read, listen to and understand the Bhagavad Gītā</h1>
            <p lang="mr" className="mt-3 text-xl text-navy/80">भगवद्गीता वाचा, ऐका आणि समजून घ्या</p>
            <p className="mt-4 max-w-prose text-muted">
              All 18 chapters and 700 verses in the original Sanskrit with transliteration, Marathi and English study aids,
              word meanings, topics, quizzes and a study assistant that cites only verified verses.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/chapters" className="rounded-md bg-saffron px-5 py-2.5 font-medium text-white">Begin reading</Link>
              <Link href="/chapters/2/47" className="rounded-md border border-navy px-5 py-2.5 font-medium text-navy">Shloka 2.47</Link>
              <Link href="/ask" className="rounded-md px-5 py-2.5 font-medium text-navy underline-offset-4 hover:underline">Ask a question →</Link>
            </div>
          </div>
          <ChariotScene className="mx-auto w-full max-w-md" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        <Suspense fallback={<div className="h-64 rounded-2xl border border-sand bg-white/60" />}>
          <DailyTeaser />
        </Suspense>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-6" aria-labelledby="chapters-h">
        <div className="mb-6 flex items-end justify-between">
          <h2 id="chapters-h" className="font-serif text-3xl text-navy">The 18 chapters <span lang="mr" className="text-xl text-muted">· १८ अध्याय</span></h2>
          <Link href="/chapters" className="text-sm text-navy underline-offset-4 hover:underline">All chapters</Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CHAPTERS.map((c) => <li key={c.chapter}><ChapterCard chapter={c} /></li>)}
        </ul>
      </section>

      <Divider className="mx-auto my-12 max-w-3xl px-4" />

      <section className="mx-auto max-w-6xl px-4" aria-labelledby="topics-h">
        <h2 id="topics-h" className="font-serif text-3xl text-navy">Explore by topic <span lang="mr" className="text-xl text-muted">· विषयानुसार</span></h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <li key={t.slug}>
              <Link href={`/topics/${t.slug}`} className="block rounded-full border border-sand bg-white/70 px-4 py-2 text-sm text-navy hover:border-gold">
                {t.titleEn} <span lang="mr" className="text-muted">· {t.titleMr}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto mt-14 grid max-w-6xl gap-6 px-4 md:grid-cols-3">
        {[
          { h: "Verified text", p: "The Sanskrit comes from a documented public-domain source with pinned checksums, numbered per the 700-verse edition.", href: "/about#sources" },
          { h: "Study, then test", p: "Chapter quizzes at three levels — every question is generated from the verified text.", href: "/learn" },
          { h: "Your journey", p: "Bookmarks, private notes, reading streaks and progress — no account needed to begin.", href: "/dashboard" },
        ].map((f) => (
          <Link key={f.h} href={f.href} className="rounded-xl border border-sand bg-white/70 p-5 hover:border-gold">
            <h3 className="font-serif text-xl text-navy">{f.h}</h3>
            <p className="mt-2 text-sm text-muted">{f.p}</p>
          </Link>
        ))}
      </section>
    </>
  );
}
