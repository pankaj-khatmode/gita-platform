import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ALL_VERSES, getVerseByRef } from "@/lib/content";
import { getDailyOverride, getPublishedOverlay } from "@/lib/content/published";
import { dailyVerseIndex, isDateKey, previousDateKeys } from "@/lib/daily";
import { todayKey } from "@/lib/today";
import { VerseReader } from "@/components/verse/VerseReader";

export const metadata: Metadata = { title: "Daily Shloka · आजचा श्लोक", description: "One verse of the Bhagavad Gita each day, with no repeats across 700 days." };

async function Daily({ searchParams }: { searchParams: PageProps<"/daily">["searchParams"] }) {
  const today = await todayKey();
  const q = (await searchParams).date;
  const requested = typeof q === "string" && isDateKey(q) && q <= today ? q : today;
  const override = await getDailyOverride(requested);
  const verse = (override && getVerseByRef(override)) || ALL_VERSES[dailyVerseIndex(requested)];
  const archive = previousDateKeys(today, 14);
  return (
    <>
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <p className="text-sm font-semibold uppercase tracking-wide text-saffron">Daily Shloka · <span lang="mr">आजचा श्लोक</span></p>
        <p className="text-muted">{requested === today ? `Today, ${today} (IST)` : `Verse for ${requested}`}{requested !== today && <> · <Link className="underline" href="/daily">back to today</Link></>}</p>
      </div>
      <VerseReader verse={verse} heading="h2" published={await getPublishedOverlay(verse.ref)} />
      <section className="mx-auto max-w-3xl px-4" aria-labelledby="archive">
        <h2 id="archive" className="font-serif text-xl text-navy">Previous daily verses <span lang="mr" className="text-base text-muted">· मागील श्लोक</span></h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {archive.map((d) => {
            const v = ALL_VERSES[dailyVerseIndex(d)];
            return (
              <li key={d}>
                <Link href={`/daily?date=${d}`} className="flex justify-between rounded-lg border border-sand bg-white/70 px-3 py-2 text-sm hover:border-gold">
                  <span>{d}</span><span className="font-semibold text-saffron">{v.ref}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">The schedule is a fixed permutation of all 700 verses, so no verse repeats within a 700-day cycle. Editors may choose a specific verse for a festival day; the archive shows the scheduled verse.</p>
      </section>
    </>
  );
}

export default function DailyPage(props: PageProps<"/daily">) {
  return (
    <>
      <h1 className="sr-only">Daily Shloka</h1>
      <Suspense fallback={<div className="mx-auto h-96 max-w-3xl px-4 py-8 text-muted">Loading today’s verse…</div>}>
        <Daily searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
