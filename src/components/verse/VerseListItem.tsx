import Link from "next/link";
import type { Verse } from "@/lib/content/types";
import { verseUrl } from "@/lib/content/data";

export function VerseListItem({ verse, note }: { verse: Verse; note?: string }) {
  return (
    <li>
      <Link href={verseUrl(verse)} className="group block rounded-lg border border-sand bg-white/70 p-4 transition-colors hover:border-gold hover:bg-white">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="font-serif text-sm font-semibold text-saffron">{verse.ref}</span>
          {note && <span className="text-xs text-muted">{note}</span>}
        </div>
        <p lang="sa" className="deva text-navy">{verse.sanskrit.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
        <p className="iast mt-1 text-sm text-muted">{verse.iast[0]}…</p>
      </Link>
    </li>
  );
}
