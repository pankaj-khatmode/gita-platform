export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "draft" | "ok" | "ai" | "info" }) {
  const tones = {
    neutral: "bg-parchment text-muted border-sand",
    draft: "bg-amber-50 text-amber-900 border-amber-300",
    ok: "bg-emerald-50 text-emerald-900 border-emerald-300",
    ai: "bg-indigo-50 text-indigo-900 border-indigo-300",
    info: "bg-sky-50 text-sky-900 border-sky-300",
  } as const;
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function DraftBadge({ ai = false }: { ai?: boolean }) {
  return <Badge tone="draft">{ai ? "AI-assisted draft · review pending" : "Draft · editorial review pending"}</Badge>;
}

export function SectionTitle({ en, mr, id }: { en: string; mr?: string; id?: string }) {
  return (
    <h2 id={id} className="flex flex-wrap items-baseline gap-x-3 font-serif text-xl text-navy">
      {en}
      {mr && <span lang="mr" className="text-base text-muted">{mr}</span>}
    </h2>
  );
}

export function Pending({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-sand bg-cream px-3 py-2 text-sm text-muted">{children}</p>;
}
