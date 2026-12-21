import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getChapter, getVerseByRef } from "@/lib/content";
import { search } from "@/lib/search";
import { VerseListItem } from "@/components/verse/VerseListItem";

export const metadata: Metadata = { title: "Search", description: "Search the Bhagavad Gita by verse number, Sanskrit, transliteration, Marathi, English or topic." };

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw : "";
  const res = search(q);
  return (
    <>
      <form role="search" action="/search" className="mt-6 flex gap-2">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" name="q" defaultValue={q} placeholder="2.47, karmanye, कर्मण्येव, anger, राग, peace…" maxLength={200}
          className="flex-1 rounded-lg border border-sand bg-white px-4 py-3 text-lg" />
        <button className="rounded-lg bg-navy px-5 text-cream">Search</button>
      </form>
      {q && (
        <div className="mt-8 space-y-8" aria-live="polite">
          {res.direct && !res.direct.verse && (
            <p>Go to <Link className="font-semibold text-navy underline" href={`/chapters/${res.direct.chapter}`}>Chapter {res.direct.chapter}: {getChapter(res.direct.chapter)!.nameIast}</Link></p>
          )}
          {res.chapters.length > 0 && (
            <section><h2 className="font-serif text-xl text-navy">Chapters</h2>
              <ul className="mt-2 flex flex-wrap gap-2">{res.chapters.map((n) => <li key={n}><Link className="rounded-full border border-sand px-3 py-1 text-sm" href={`/chapters/${n}`}>{n}. {getChapter(n)!.nameIast}</Link></li>)}</ul>
            </section>
          )}
          {res.topics.length > 0 && (
            <section><h2 className="font-serif text-xl text-navy">Topics</h2>
              <ul className="mt-2 flex flex-wrap gap-2">{res.topics.map((t) => <li key={t.slug}><Link className="rounded-full border border-sand px-3 py-1 text-sm" href={`/topics/${t.slug}`}>{t.titleEn} · <span lang="mr">{t.titleMr}</span></Link></li>)}</ul>
            </section>
          )}
          <section>
            <h2 className="font-serif text-xl text-navy">Verses <span className="text-sm text-muted">({res.hits.length})</span></h2>
            {res.hits.length === 0 ? <p className="mt-2 text-muted">No verses matched. Try a verse number like 2.47, a Sanskrit word, or a topic.</p> : (
              <ol className="mt-3 grid gap-3">{res.hits.map((h) => <VerseListItem key={h.ref} verse={getVerseByRef(h.ref)!} note={h.matched.filter((m) => !m.startsWith("topic:")).join(", ")} />)}</ol>
            )}
          </section>
          <p className="text-xs text-muted">English and Marathi search covers verses that have published study notes; Sanskrit and transliteration search covers all 700 verses.</p>
        </div>
      )}
    </>
  );
}

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Search <span lang="mr" className="text-2xl text-muted">· शोध</span></h1>
      <Suspense fallback={<p className="mt-6 text-muted">Loading…</p>}>
        <Results searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
