import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { findVerse } from "@/lib/admin/validation";
import { setReviewStatus } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, Status, btnDanger, btnGhost, gate, when } from "../_ui";

export const metadata: Metadata = { title: "Review queue", robots: { index: false } };

type Tr = { id: number; kind: string; body: string; status: string; updated_at: string; verses: { ref: string }; translation_editions: { title: string; lang: string } };
type Wm = { verse_id: number; edition_id: string; word_iast: string; verses: { ref: string } };
type Au = { id: number; kind: string; artist: string; license: string; storage_path: string; verses: { ref: string } | null; chapter: number | null };

function ReviewButtons({ table, id, ref, extra }: { table: string; id?: number; ref?: string; extra?: Record<string, string | number> }) {
  return (
    <div className="flex gap-2">
      {(["verified", "rejected"] as const).map((s) => (
        <form key={s} action={setReviewStatus}>
          <input type="hidden" name="table" value={table} />
          {id !== undefined && <input type="hidden" name="id" value={id} />}
          {Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input type="hidden" name="status" value={s} />
          <input type="hidden" name="ref" value={ref ?? ""} />
          <input type="hidden" name="back" value="/admin/review" />
          <Submit className={s === "verified" ? "rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white" : btnDanger}>{s === "verified" ? "Verify & publish" : "Reject"}</Submit>
        </form>
      ))}
    </div>
  );
}

async function Queue({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["reviewer", "editor"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const [tr, wm, au] = await Promise.all([
    ctx.db.from("translations").select("id, kind, body, status, updated_at, verses(ref), translation_editions(title, lang)").eq("status", "draft_review_pending").order("updated_at").limit(100),
    ctx.db.from("word_meanings").select("verse_id, edition_id, word_iast, verses(ref)").eq("status", "draft_review_pending").limit(1000),
    ctx.db.from("audio_files").select("id, kind, artist, license, storage_path, chapter, verses(ref)").eq("status", "draft_review_pending").limit(100),
  ]);
  const groups = new Map<string, { ref: string; verse_id: number; edition_id: string; words: string[] }>();
  for (const w of (wm.data ?? []) as unknown as Wm[]) {
    const k = `${w.verse_id}|${w.edition_id}`;
    if (!groups.has(k)) groups.set(k, { ref: w.verses.ref, verse_id: w.verse_id, edition_id: w.edition_id, words: [] });
    groups.get(k)!.words.push(w.word_iast);
  }
  const translations = (tr.data ?? []) as unknown as Tr[];
  const audio = (au.data ?? []) as unknown as Au[];
  return (
    <>
      <Flash searchParams={searchParams} />
      <p className="mb-6 rounded-md bg-parchment/60 p-3 text-sm">Check each item against the Sanskrit shown beside it. You cannot verify your own edits. Verifying publishes the item (if its edition is published).</p>

      <h2 className="font-serif text-xl text-navy">Text layers ({translations.length})</h2>
      <ul className="mt-3 space-y-4">
        {translations.map((t) => {
          const v = findVerse(t.verses.ref);
          return (
            <li key={t.id} className="grid gap-4 rounded-xl border border-sand bg-white/80 p-4 md:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-navy"><Link className="underline" href={`/admin/verses?ref=${t.verses.ref}`}>{t.verses.ref}</Link> · {t.kind} · {t.translation_editions.title}</p>
                <p lang="sa" className="deva mt-2 text-navy">{v?.sanskrit.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
                <p className="iast mt-1 text-sm text-muted">{v?.iast.join(" ")}</p>
              </div>
              <div>
                <p lang={t.translation_editions.lang} className="whitespace-pre-wrap">{t.body}</p>
                <p className="mt-2 text-xs text-muted"><Status status={t.status} /> · edited {when(t.updated_at)}</p>
                <div className="mt-3"><ReviewButtons table="translations" id={t.id} ref={t.verses.ref} /></div>
              </div>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 font-serif text-xl text-navy">Word meanings ({groups.size} verses)</h2>
      <ul className="mt-3 space-y-2">
        {[...groups.values()].map((g) => (
          <li key={`${g.verse_id}|${g.edition_id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sand bg-white/80 p-3">
            <span className="text-sm"><Link className="font-semibold text-navy underline" href={`/admin/verses?ref=${g.ref}`}>{g.ref}</Link> · {g.edition_id} · <span className="iast">{g.words.slice(0, 6).join(", ")}{g.words.length > 6 ? "…" : ""}</span> ({g.words.length} changed)</span>
            <Link className={btnGhost} href={`/admin/verses?ref=${g.ref}#words`}>Review in editor</Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-serif text-xl text-navy">Audio ({audio.length})</h2>
      <ul className="mt-3 space-y-2">
        {audio.map((a) => (
          <li key={a.id} className="rounded-lg border border-sand bg-white/80 p-3 text-sm">
            <p>{a.verses?.ref ?? `Chapter ${a.chapter}`} · {a.kind} · {a.artist} · {a.license}</p>
            <Link className="text-navy underline" href="/admin/audio">Listen and review</Link>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm"><Link className="text-navy underline" href="/admin/chapters">Chapter summaries</Link> are reviewed on their own page.</p>
    </>
  );
}

export default function ReviewPage(props: PageProps<"/admin/review">) {
  return (
    <div>
      <PageTitle sub="Everything waiting for a reviewer.">Review queue</PageTitle>
      <Suspense fallback={<AdminLoading />}><Queue searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
