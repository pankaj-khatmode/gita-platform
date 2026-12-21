import type { Metadata } from "next";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { AdminLoading, PageTitle, gate, when } from "../_ui";

export const metadata: Metadata = { title: "Change log", robots: { index: false } };

type Change = { id: number; table_name: string; row_pk: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; changed_by: string | null; changed_at: string };
const IGNORE = new Set(["updated_at", "updated_by", "summary_updated_by"]);
const show = (v: unknown) => { const s = typeof v === "string" ? v : JSON.stringify(v); return s.length > 120 ? `${s.slice(0, 120)}…` : s; };

async function Log() {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin", "editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("content_changes").select("*").order("changed_at", { ascending: false }).limit(150);
  const rows = (data ?? []) as Change[];
  return (
    <table className="w-full text-left text-sm">
      <thead><tr className="border-b border-sand"><th className="py-2">When</th><th>What</th><th>Who</th><th>Changes</th></tr></thead>
      <tbody>
        {rows.map((c) => {
          const keys = [...new Set([...Object.keys(c.before ?? {}), ...Object.keys(c.after ?? {})])]
            .filter((k) => !IGNORE.has(k) && JSON.stringify(c.before?.[k]) !== JSON.stringify(c.after?.[k]));
          return (
            <tr key={c.id} className="border-b border-sand/60 align-top">
              <td className="py-2 pr-2 whitespace-nowrap text-xs">{when(c.changed_at)}</td>
              <td className="pr-2">{c.action} {c.table_name} #{c.row_pk}</td>
              <td className="pr-2 font-mono text-xs">{c.changed_by ? c.changed_by.slice(0, 8) : "system"}</td>
              <td className="text-xs">
                {keys.slice(0, 6).map((k) => (
                  <p key={k}><span className="font-semibold">{k}</span>: {c.before && k in c.before ? <del className="text-red-800">{show(c.before[k])}</del> : null} {c.after && k in c.after ? <ins className="text-emerald-800 no-underline">{show(c.after[k])}</ins> : null}</p>
                ))}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function AuditPage() {
  return (
    <div>
      <PageTitle sub="Every change to translations, word meanings, audio, chapter summaries, daily overrides, editions, quizzes and roles (latest 150).">Change log</PageTitle>
      <Suspense fallback={<AdminLoading />}><Log /></Suspense>
    </div>
  );
}
