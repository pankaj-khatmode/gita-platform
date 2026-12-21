import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCuration, neighbours } from "@/lib/content";
import { findVerse } from "@/lib/admin/validation";
import { getStaffContext, hasAnyRole } from "@/lib/supabase/session";
import { SanskritBlock } from "@/components/verse/SanskritBlock";
import { deleteContent, saveTranslation, saveWordMeanings, setReviewStatus } from "../actions";
import { Submit, TranslationEditor, WordMeaningsEditor } from "../_client";
import { AdminLoading, Flash, PageTitle, Status, btnDanger, btnGhost, gate, input, when } from "../_ui";

export const metadata: Metadata = { title: "Edit verse", robots: { index: false } };

type Tr = { id: number; edition_id: string; kind: string; body: string; status: string; updated_at: string };
type Wm = { position: number; edition_id: string; word_iast: string; meaning_en: string | null; meaning_mr: string | null; status: string };

function StatusForm({ table, status, label, hidden, className }: { table: string; status: string; label: string; hidden: Record<string, string | number>; className: string }) {
  return (
    <form action={setReviewStatus}>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="status" value={status} />
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <Submit className={className}>{label}</Submit>
    </form>
  );
}

async function Editor({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref.trim() : "2.47";
  const verse = findVerse(ref);
  const picker = (
    <form className="mb-6 flex items-end gap-2" action="/admin/verses">
      <label className="text-sm font-medium text-navy">Verse<input name="ref" defaultValue={ref} className={input} placeholder="2.47" /></label>
      <button className={btnGhost}>Open</button>
    </form>
  );
  if (!verse) return <>{picker}<p role="alert">Unknown verse “{ref}”.</p></>;

  const { data: v } = await ctx.db.from("verses").select("id").eq("chapter", verse.chapter).eq("verse", verse.verse).maybeSingle();
  if (!v) return <>{picker}<p role="alert">This verse is not in the database. Run supabase/seed.sql.</p></>;
  const [{ data: eds }, { data: trs }, { data: wms }] = await Promise.all([
    ctx.db.from("translation_editions").select("id, title, lang, is_published").order("id"),
    ctx.db.from("translations").select("id, edition_id, kind, body, status, updated_at").eq("verse_id", v.id).order("edition_id"),
    ctx.db.from("word_meanings").select("position, edition_id, word_iast, meaning_en, meaning_mr, status").eq("verse_id", v.id).order("position"),
  ]);
  const editions = (eds ?? []) as { id: string; title: string; lang: string; is_published: boolean }[];
  const translations = (trs ?? []) as Tr[];
  const words = (wms ?? []) as Wm[];
  const existing = Object.fromEntries(translations.map((t) => [`${t.edition_id}|${t.kind}`, t.body]));
  const canEdit = hasAnyRole(ctx.roles, ["editor"]);
  const canReview = hasAnyRole(ctx.roles, ["reviewer"]);
  const back = `/admin/verses?ref=${ref}`;
  const { prev, next } = neighbours(ref);
  const wordEditions = [...new Set([...words.map((w) => w.edition_id), ...editions.filter((e) => e.lang === "en").map((e) => e.id).slice(0, 1)])];
  const draftWords = getCuration(ref)?.wordMeanings ?? [];

  return (
    <>
      {picker}
      <Flash searchParams={searchParams} />
      <div className="mb-6 flex items-center justify-between text-sm">
        {prev ? <Link className="text-navy underline" href={`/admin/verses?ref=${prev.ref}`}>← {prev.ref}</Link> : <span />}
        <Link className="text-navy underline" href={`/chapters/${verse.chapter}/${verse.verse}`}>View on site</Link>
        {next ? <Link className="text-navy underline" href={`/admin/verses?ref=${next.ref}`}>{next.ref} →</Link> : <span />}
      </div>
      <section className="rounded-xl border border-sand bg-white/80 p-5 text-center">
        <p className="mb-2 text-xs text-muted">Sanskrit and IAST come from the checksum-verified source and cannot be edited here.</p>
        <SanskritBlock verse={verse} size="sm" />
      </section>

      <h2 className="mt-8 font-serif text-xl text-navy">Text layers</h2>
      <table className="mt-3 w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">Edition</th><th>Layer</th><th>Text</th><th>Status</th><th /></tr></thead>
        <tbody>
          {translations.map((t) => (
            <tr key={t.id} className="border-b border-sand/60 align-top">
              <td className="py-2 pr-2">{t.edition_id}</td><td className="pr-2">{t.kind}</td>
              <td className="max-w-md whitespace-pre-wrap pr-2">{t.body}</td>
              <td className="pr-2"><Status status={t.status} /><p className="text-xs text-muted">{when(t.updated_at)}</p></td>
              <td className="space-y-1">
                {canReview && t.status !== "verified" && <StatusForm table="translations" status="verified" label="Verify" hidden={{ id: t.id, ref, back }} className="rounded-md bg-emerald-700 px-2 py-1 text-xs text-white" />}
                {canReview && t.status !== "rejected" && <StatusForm table="translations" status="rejected" label="Reject" hidden={{ id: t.id, ref, back }} className="rounded-md border border-red-300 px-2 py-1 text-xs text-red-800" />}
                {canEdit && (
                  <form action={deleteContent}>
                    <input type="hidden" name="table" value="translations" /><input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="ref" value={ref} /><input type="hidden" name="back" value={back} />
                    <Submit className="px-2 py-1 text-xs text-red-800 underline" confirm="Delete this text?">Delete</Submit>
                  </form>
                )}
              </td>
            </tr>
          ))}
          {!translations.length && <tr><td colSpan={5} className="py-3 text-muted">No text in the database for this verse yet.</td></tr>}
        </tbody>
      </table>
      {canEdit && (
        <div className="mt-4 rounded-xl border border-sand bg-white/80 p-5">
          <h3 className="mb-3 font-semibold text-navy">Write or edit</h3>
          <TranslationEditor verseRef={ref} editions={editions} existing={existing} action={saveTranslation} />
        </div>
      )}

      <h2 id="words" className="mt-8 font-serif text-xl text-navy">Word-by-word meanings</h2>
      {wordEditions.map((ed) => {
        const rows = words.filter((w) => w.edition_id === ed);
        const initial = (rows.length ? rows.map((w) => ({ iast: w.word_iast, en: w.meaning_en ?? "", mr: w.meaning_mr ?? "" })) : draftWords)
          .map((w) => `${w.iast} | ${w.en} | ${w.mr}`).join("\n");
        const pending = rows.filter((w) => w.status !== "verified").length;
        return (
          <div key={ed} className="mt-3 rounded-xl border border-sand bg-white/80 p-5">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <p className="font-semibold text-navy">{ed}</p>
              <span className="text-sm text-muted">{rows.length} words · {pending} awaiting review</span>
              {canReview && pending > 0 && <StatusForm table="word_meanings" status="verified" label="Verify all" hidden={{ verse_id: v.id, edition_id: ed, ref, back }} className="rounded-md bg-emerald-700 px-2 py-1 text-xs text-white" />}
              {canEdit && rows.length > 0 && (
                <form action={deleteContent}>
                  <input type="hidden" name="table" value="word_meanings" /><input type="hidden" name="verse_id" value={v.id} />
                  <input type="hidden" name="edition_id" value={ed} /><input type="hidden" name="ref" value={ref} /><input type="hidden" name="back" value={back} />
                  <Submit className={btnDanger} confirm="Delete all word meanings of this edition for this verse?">Delete all</Submit>
                </form>
              )}
            </div>
            {rows.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2 text-xs">
                {rows.map((w) => <li key={w.position} className="flex items-center gap-1"><span className="iast">{w.word_iast}</span><Status status={w.status} /></li>)}
              </ul>
            )}
            {canEdit && <WordMeaningsEditor verseRef={ref} verseIast={verse.iast} editionId={ed} initial={initial} action={saveWordMeanings} />}
          </div>
        );
      })}
    </>
  );
}

export default function VerseAdminPage(props: PageProps<"/admin/verses">) {
  return (
    <div>
      <PageTitle sub="Translations, bhāvārtha, explanations, lessons and word meanings for one shloka.">Verse editor</PageTitle>
      <Suspense fallback={<AdminLoading />}><Editor searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
