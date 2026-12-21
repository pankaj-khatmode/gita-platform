import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext, hasAnyRole } from "@/lib/supabase/session";
import { saveChapterSummary, setChapterStatus } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, Status, btnDanger, gate, input } from "../_ui";

export const metadata: Metadata = { title: "Chapter summaries", robots: { index: false } };

type Ch = { number: number; name_iast: string; title_english: string; summary_en: string | null; summary_mr: string | null; summary_status: string };

async function Chapters({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("chapters").select("number, name_iast, title_english, summary_en, summary_mr, summary_status").order("number");
  const chapters = (data ?? []) as Ch[];
  const canEdit = hasAnyRole(ctx.roles, ["editor"]);
  const canReview = hasAnyRole(ctx.roles, ["reviewer"]);
  if (!chapters.length) return <p role="alert">No chapters in the database. Run supabase/seed.sql.</p>;
  return (
    <>
      <Flash searchParams={searchParams} />
      <ul className="space-y-4">
        {chapters.map((c) => (
          <li key={c.number} id={`ch-${c.number}`} className="rounded-xl border border-sand bg-white/80 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-serif text-lg text-navy">{c.number}. {c.name_iast} — {c.title_english}</h2>
              <Status status={c.summary_status} />
            </div>
            {canEdit ? (
              <form action={saveChapterSummary} className="mt-3 grid gap-3 md:grid-cols-2">
                <input type="hidden" name="chapter" value={c.number} />
                <label className="text-sm font-medium text-navy">English summary<textarea name="summary_en" rows={4} defaultValue={c.summary_en ?? ""} className={input} /></label>
                <label className="text-sm font-medium text-navy">Marathi summary<textarea name="summary_mr" lang="mr" rows={4} defaultValue={c.summary_mr ?? ""} className={input} /></label>
                <div><Submit>Save draft</Submit></div>
              </form>
            ) : (
              <div className="mt-3 grid gap-3 md:grid-cols-2 text-sm"><p>{c.summary_en}</p><p lang="mr">{c.summary_mr}</p></div>
            )}
            {canReview && (
              <div className="mt-3 flex gap-2">
                {(["verified", "rejected"] as const).filter((s) => s !== c.summary_status).map((s) => (
                  <form key={s} action={setChapterStatus}>
                    <input type="hidden" name="chapter" value={c.number} /><input type="hidden" name="status" value={s} />
                    <Submit className={s === "verified" ? "rounded-md bg-emerald-700 px-3 py-1.5 text-sm text-white" : btnDanger}>{s === "verified" ? "Verify & publish" : "Reject"}</Submit>
                  </form>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function ChaptersAdminPage(props: PageProps<"/admin/chapters">) {
  return (
    <div>
      <PageTitle sub="Verified summaries replace the draft summaries on chapter pages.">Chapter summaries</PageTitle>
      <Suspense fallback={<AdminLoading />}><Chapters searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
