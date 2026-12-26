import type { Metadata } from "next";
import Link from "next/link";
import { getLifeSituations } from "@/lib/content/guides-server";

export const metadata: Metadata = {
  title: "Gita for Everyday Life",
  description: "Real-life situations — stress, anger, fear, grief, decisions, failure, focus, relationships — with the Bhagavad Gita verses that speak to them and a small daily practice.",
};

export default async function LifePage() {
  const situations = await getLifeSituations();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="text-sm font-semibold uppercase tracking-wide text-saffron">Apply · <span lang="mr">आचरण</span></p>
      <h1 className="mt-1 font-serif text-4xl text-navy">Gita for Everyday Life <span lang="mr" className="block text-2xl text-muted sm:inline">· दैनंदिन जीवनात गीता</span></h1>
      <p className="mt-3 max-w-3xl text-muted">
        Choose what you are facing. Each page brings together verses that speak to it, a short reflection and one small practice for today.
        The reflections are our editors&apos; interpretation, not scripture; the verses are always shown in the original Sanskrit.
      </p>
      <ul className="reveal mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {situations.map((s) => (
          <li key={s.slug}>
            <Link href={`/life/${s.slug}`} className="group flex h-full flex-col rounded-xl border border-sand bg-white/75 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-gold hover:shadow">
              <span aria-hidden className="text-2xl">{s.icon}</span>
              <span className="mt-2 font-serif text-lg text-navy">{s.titleEn}</span>
              <span lang="mr" className="text-muted">{s.titleMr}</span>
              <span className="mt-2 text-sm text-ink/80">{s.promptEn}…</span>
              <span className="mt-auto pt-3 text-xs text-saffron">{s.verses.map((v) => v.ref).join(" · ")}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs text-muted">
        This guidance is for reflection and is not a substitute for medical, psychological or legal advice. If you are in distress, please reach out to someone you trust or a professional.
      </p>
    </div>
  );
}
