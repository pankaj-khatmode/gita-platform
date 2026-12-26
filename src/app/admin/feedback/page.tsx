import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FEEDBACK_LABEL, FEEDBACK_STATUS, type FeedbackKind } from "@/lib/feedback";
import { getStaffContext } from "@/lib/supabase/session";
import { triageFeedback } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, gate, input, when } from "../_ui";

export const metadata: Metadata = { title: "Reports & feedback", robots: { index: false } };

type Row = { id: string; kind: FeedbackKind; ref: string | null; message: string; contact: string | null; page: string | null; status: string; admin_note: string | null; created_at: string; handled_at: string | null };

async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin", "editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const sp = await searchParams;
  const filter = typeof sp.status === "string" && (FEEDBACK_STATUS as readonly string[]).includes(sp.status) ? sp.status : "new";
  const canTriage = ctx.roles.includes("admin") || ctx.roles.includes("editor");
  const [{ data }, ...counts] = await Promise.all([
    ctx.db.from("feedback").select("id, kind, ref, message, contact, page, status, admin_note, created_at, handled_at").eq("status", filter).order("created_at", { ascending: false }).limit(200),
    ...FEEDBACK_STATUS.map((s) => ctx.db.from("feedback").select("*", { count: "exact", head: true }).eq("status", s)),
  ]);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <Flash searchParams={searchParams} />
      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        {FEEDBACK_STATUS.map((s, i) => (
          <Link key={s} href={`/admin/feedback?status=${s}`} aria-current={s === filter ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${s === filter ? "border-navy bg-navy text-cream" : "border-sand text-navy"}`}>
            {s.replace("_", " ")} ({counts[i].count ?? 0})
          </Link>
        ))}
      </nav>
      {rows.length === 0 && <p className="mt-6 text-muted">No reports with this status.</p>}
      <ul className="mt-6 grid gap-4">
        {rows.map((r) => (
          <li key={r.id} className="rounded-xl border border-sand bg-white/80 p-4">
            <p className="text-xs text-muted">
              {when(r.created_at)} · <strong className="text-navy">{FEEDBACK_LABEL[r.kind]?.en ?? r.kind}</strong>
              {r.ref && <> · <Link className="underline" href={`/chapters/${r.ref.replace(".", "/")}`}>verse {r.ref}</Link> · <Link className="underline" href={`/admin/verses?ref=${r.ref}`}>edit</Link></>}
              {r.page && !r.ref && <> · page {r.page}</>}
            </p>
            <p className="mt-2 whitespace-pre-wrap">{r.message}</p>
            {r.contact && <p className="mt-1 text-sm text-muted">Contact: {r.contact}</p>}
            {canTriage ? (
              <form action={triageFeedback} className="mt-3 flex flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="filter" value={filter} />
                <label className="text-sm font-medium text-navy">Status
                  <select name="status" defaultValue={r.status} className={input}>
                    {FEEDBACK_STATUS.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                  </select>
                </label>
                <label className="min-w-64 flex-1 text-sm font-medium text-navy">Internal note
                  <input name="admin_note" defaultValue={r.admin_note ?? ""} maxLength={2000} className={input} />
                </label>
                <Submit>Save</Submit>
              </form>
            ) : r.admin_note && <p className="mt-2 text-sm text-muted">Note: {r.admin_note}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function FeedbackAdminPage(props: PageProps<"/admin/feedback">) {
  return (
    <div>
      <PageTitle sub="Problems reported by readers. Editors check each report against the Sanskrit and the sources, correct the content in the verse editor, then resolve it. The reader's words are stored as written.">Reports &amp; feedback</PageTitle>
      <Suspense fallback={<AdminLoading />}><Reports searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
