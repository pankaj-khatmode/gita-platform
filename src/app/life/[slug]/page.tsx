import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCuration, getVerseByRef, verseUrl } from "@/lib/content";
import { LIFE_SITUATIONS } from "@/lib/content/guides";
import { getLifeSituations } from "@/lib/content/guides-server";
import { Badge, DraftBadge } from "@/components/ui/Badge";
import { Divider } from "@/components/ui/Motifs";
import { PracticeTracker } from "@/components/life/PracticeTracker";

export function generateStaticParams() {
  return LIFE_SITUATIONS.map((s) => ({ slug: s.slug }));
}

async function find(slug: string) {
  return (await getLifeSituations()).find((s) => s.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/life/[slug]">): Promise<Metadata> {
  const s = await find((await params).slug);
  return s ? { title: `${s.titleEn} — Gita for Everyday Life`, description: s.promptEn } : {};
}

export default async function LifeSituationPage({ params }: PageProps<"/life/[slug]">) {
  const s = await find((await params).slug);
  if (!s) notFound();
  const all = await getLifeSituations();
  const i = all.findIndex((x) => x.slug === s.slug);
  const next = all[(i + 1) % all.length];
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/life" className="hover:underline">Everyday Life</Link> › {s.titleEn}</nav>
      <header className="mt-3">
        <span aria-hidden className="text-3xl">{s.icon}</span>
        <h1 className="mt-1 font-serif text-4xl text-navy">{s.titleEn}</h1>
        <p lang="mr" className="text-2xl text-muted">{s.titleMr}</p>
        <p className="mt-3 text-lg">{s.promptEn}…</p>
        <p lang="mr" className="text-muted">{s.promptMr}…</p>
      </header>

      <section aria-labelledby="verses" className="mt-8">
        <h2 id="verses" className="font-serif text-2xl text-navy">What the Gita says <span lang="mr" className="text-lg text-muted">· गीता काय सांगते</span></h2>
        <ol className="mt-4 grid gap-4">
          {s.verses.map(({ ref }) => {
            const v = getVerseByRef(ref)!;
            const c = getCuration(ref);
            return (
              <li key={ref} className="rounded-xl border border-sand bg-white/80 p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={verseUrl(v)} className="font-serif font-semibold text-saffron hover:underline">Shloka {ref} →</Link>
                  {c && <DraftBadge ai={c.origin === "ai_draft"} />}
                </div>
                <p lang="sa" className="deva mt-2 text-lg text-navy">{v.sanskrit.map((l, k) => <span key={k} className="block">{l}</span>)}</p>
                {c?.translation.en && <p className="mt-2">{c.translation.en}</p>}
                {c?.translation.mr && <p lang="mr" className="mt-1 text-muted">{c.translation.mr}</p>}
              </li>
            );
          })}
        </ol>
      </section>

      <Divider className="my-8" />

      <section aria-labelledby="reflection">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="reflection" className="font-serif text-2xl text-navy">Reflection <span lang="mr" className="text-lg text-muted">· चिंतन</span></h2>
          <Badge tone="info">Editorial interpretation · review pending</Badge>
        </div>
        <p className="mt-3 leading-relaxed">{s.reflectionEn}</p>
        <p lang="mr" className="mt-3 leading-relaxed text-ink/85">{s.reflectionMr}</p>
      </section>

      <section aria-labelledby="practice" className="mt-8 rounded-xl border border-gold/50 bg-parchment/60 p-5">
        <h2 id="practice" className="font-serif text-2xl text-navy">Today&apos;s practice <span lang="mr" className="text-lg text-muted">· आजचा सराव</span></h2>
        <p className="mt-3">{s.practiceEn}</p>
        <p lang="mr" className="mt-2 text-ink/85">{s.practiceMr}</p>
        <Suspense fallback={<p className="mt-4 h-10" aria-hidden />}><PracticeTracker slug={s.slug} /></Suspense>
      </section>

      <p className="mt-8 text-xs text-muted">
        Verse references are automatically checked against the Sanskrit. Reflections and practices are original editorial text, not scripture and not taken from any published commentary.
        This is not a substitute for medical, psychological or legal advice.
      </p>
      <nav aria-label="More situations" className="mt-8 flex items-center justify-between border-t border-sand pt-6 text-sm">
        <Link href="/life" className="text-muted hover:underline">All situations</Link>
        <Link href={`/life/${next.slug}`} className="rounded-lg border border-sand px-4 py-2 text-navy hover:bg-parchment">{next.titleEn} →</Link>
      </nav>
    </article>
  );
}
