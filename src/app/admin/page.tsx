import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ALL_VERSES, AUDIO_TRACKS, CHAPTERS, CURATED_REFS, TOPICS } from "@/lib/content";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getStaffContext } from "@/lib/supabase/session";
import { AdminLoading, PageTitle, gate } from "./_ui";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

async function StaffPanel() {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin", "editor", "reviewer"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const db = ctx.db;
  const pending = async (table: string, column = "status") => {
    const { count } = await db.from(table).select("*", { count: "exact", head: true }).eq(column, "draft_review_pending");
    return count ?? 0;
  };
  const [tr, wm, au, ch] = await Promise.all([pending("translations"), pending("word_meanings"), pending("audio_files"), pending("chapters", "summary_status")]);
  return (
    <section className="rounded-xl border border-sand bg-white/80 p-5">
      <p>Signed in as <strong>{ctx.email}</strong> · roles: {ctx.roles.join(", ")}</p>
      <h2 className="mt-4 font-serif text-xl text-navy">Waiting for review</h2>
      <ul className="mt-2 grid gap-2 sm:grid-cols-4">
        {[["Translation layers", tr], ["Word meanings", wm], ["Audio recordings", au], ["Chapter summaries", ch]].map(([k, v]) => (
          <li key={k} className="rounded-lg border border-sand p-3"><p className="text-2xl font-semibold text-navy">{v}</p><p className="text-sm text-muted">{k}</p></li>
        ))}
      </ul>
      <Link href="/admin/review" className="mt-3 inline-block text-sm text-navy underline">Open the review queue</Link>
    </section>
  );
}

export default function AdminPage() {
  const rows: [string, string | number, string][] = [
    ["Chapters", CHAPTERS.length, CHAPTERS.length === 18 ? "ok" : "error"],
    ["Verses", ALL_VERSES.length, ALL_VERSES.length === 700 ? "ok" : "error"],
    ["Verses with draft study notes (in the repository)", CURATED_REFS.length, "review"],
    ["Complete public-domain chapter translation (Arnold, 1885)", "18 chapters", "ok"],
    ["Audio tracks in the repository", AUDIO_TRACKS.length, AUDIO_TRACKS.length ? "ok" : "todo"],
    ["Topics", TOPICS.length, "ok"],
    ["Accounts / database", supabaseConfigured() ? "connected" : "not configured", supabaseConfigured() ? "ok" : "todo"],
    ["AI assistant", process.env.ANTHROPIC_API_KEY ? "configured" : "no API key", process.env.ANTHROPIC_API_KEY ? "ok" : "todo"],
  ];
  return (
    <div>
      <PageTitle sub="Editors write drafts, reviewers verify them, and only verified text of published editions reaches readers. Every change is logged.">Admin dashboard</PageTitle>
      <Suspense fallback={<AdminLoading />}><StaffPanel /></Suspense>
      <h2 className="mt-8 font-serif text-xl text-navy">Content status</h2>
      <table className="mt-3 w-full text-left text-sm">
        <tbody>{rows.map(([k, v, s]) => (
          <tr key={k} className="border-b border-sand"><th className="py-2 font-medium">{k}</th><td>{v}</td><td><span className={`rounded px-2 py-0.5 text-xs ${s === "ok" ? "bg-emerald-50 text-emerald-900" : s === "error" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>{s}</span></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
