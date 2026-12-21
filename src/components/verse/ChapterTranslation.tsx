import type { ChapterTranslation as T } from "@/lib/content";

/** Renders a public-domain chapter-level translation with its speaker labels and translator's footnotes. */
export function ChapterTranslation({ data, edition }: { data: T; edition: { title: string; author: string; note: string; license: string; source: { name: string; url: string } } }) {
  const marker = (line: string) =>
    line.split(/(\[FN#\d+\])/).map((part, i) => {
      const m = part.match(/^\[FN#(\d+)\]$/);
      return m ? <sup key={i}><a href={`#arnold-fn-${m[1]}`} id={`arnold-ref-${m[1]}-${i}`} className="text-royal">[{m[1]}]</a></sup> : part;
    });
  return (
    <details className="group mt-10 rounded-xl border border-sand bg-white/70 p-5" id="full-translation">
      <summary className="cursor-pointer list-none">
        <span className="font-serif text-xl text-navy">Read the whole chapter in English</span>
        <span className="ml-2 inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800 ring-1 ring-emerald-200">Public domain</span>
        <p className="mt-1 text-sm text-muted">
          {edition.title} — {edition.author}. {edition.license} <span className="group-open:hidden">Select to expand.</span>
        </p>
      </summary>
      <p className="mt-3 rounded-md bg-parchment/60 p-3 text-sm text-muted">{edition.note}</p>
      {data.title && <h3 className="mt-4 font-serif text-lg uppercase tracking-wide text-navy">{data.title.toLowerCase()}</h3>}
      <div className="mt-3 space-y-4 font-serif leading-relaxed">
        {data.passages.map((p, i) => (
          <div key={i}>
            {p.speaker && (i === 0 || data.passages[i - 1].speaker !== p.speaker) && (
              <p className="text-sm font-semibold uppercase tracking-wide text-saffron">
                {p.speaker}{p.speakerNote && marker(`[FN#${p.speakerNote}]`)}
              </p>
            )}
            <p>{p.lines.map((l, j) => <span key={j} className="block">{marker(l)}</span>)}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm italic text-muted">{data.colophon.join(" ")}</p>
      {Object.keys(data.footnotes).length > 0 && (
        <section aria-label="Translator's footnotes" className="mt-4 border-t border-sand pt-3 text-sm text-muted">
          <h4 className="font-semibold text-navy">Translator&apos;s notes</h4>
          <ol className="mt-1 space-y-1">
            {Object.entries(data.footnotes).map(([n, t]) => <li key={n} id={`arnold-fn-${n}`}>[{n}] {t}</li>)}
          </ol>
        </section>
      )}
      <p className="mt-3 text-xs text-muted">Source: <a className="underline" href={edition.source.url}>{edition.source.name}</a>, checksum-verified.</p>
    </details>
  );
}
