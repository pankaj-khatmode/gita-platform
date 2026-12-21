import type { Metadata } from "next";
import { Suspense } from "react";
import { ALL_VERSES } from "@/lib/content";
import { dailyVerseIndex } from "@/lib/daily";
import { todayKey } from "@/lib/today";
import { getStaffContext } from "@/lib/supabase/session";
import { clearDailyOverride, setDailyOverride } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, btnDanger, gate, input } from "../_ui";

export const metadata: Metadata = { title: "Daily shloka", robots: { index: false } };

function nextDays(from: string, n: number) {
  const start = Date.parse(`${from}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(start + i * 86400000).toISOString().slice(0, 10));
}

async function Daily({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const today = await todayKey();
  const days = nextDays(today, 30);
  const { data } = await ctx.db.from("daily_shlokas").select("day, verses(ref)").gte("day", today).order("day");
  const overrides = new Map(((data ?? []) as unknown as { day: string; verses: { ref: string } }[]).map((r) => [r.day, r.verses.ref]));
  return (
    <>
      <Flash searchParams={searchParams} />
      <form action={setDailyOverride} className="flex flex-wrap items-end gap-3 rounded-xl border border-sand bg-white/80 p-5">
        <label className="text-sm font-medium text-navy">Date (IST)<input type="date" name="day" required min={today} defaultValue={today} className={input} /></label>
        <label className="text-sm font-medium text-navy">Verse<input name="ref" required placeholder="4.7" className={input} /></label>
        <Submit>Set verse for this day</Submit>
      </form>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">Date</th><th>Scheduled</th><th>Override</th><th /></tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d} className="border-b border-sand/60">
              <td className="py-2">{d}{d === today && " (today)"}</td>
              <td>{ALL_VERSES[dailyVerseIndex(d)].ref}</td>
              <td className="font-semibold text-saffron">{overrides.get(d) ?? ""}</td>
              <td>{overrides.has(d) && (
                <form action={clearDailyOverride}><input type="hidden" name="day" value={d} /><Submit className={btnDanger}>Remove</Submit></form>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function DailyAdminPage(props: PageProps<"/admin/daily">) {
  return (
    <div>
      <PageTitle sub="By default each day shows the next verse of a fixed 700-day permutation. Choose a specific verse for festivals or special days.">Daily shloka</PageTitle>
      <Suspense fallback={<AdminLoading />}><Daily searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
