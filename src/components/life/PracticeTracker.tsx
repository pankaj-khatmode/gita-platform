"use client";
import { localDayKey, practiceStreak, useNow, useUserData, userActions } from "@/lib/user-store";

/** "I did this today" for an everyday-life practice; stored on this device (and synced when signed in). */
export function PracticeTracker({ slug }: { slug: string }) {
  const data = useUserData();
  const days = data.practices?.[slug] ?? [];
  const now = useNow();
  if (!now) return <div className="mt-4 h-10" aria-hidden />;
  const today = localDayKey(now);
  const done = days.includes(today);
  const streak = practiceStreak(days, now);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" aria-pressed={done} onClick={() => userActions.togglePracticeDay(slug, today)}
        className={`rounded-full border px-4 py-2 text-sm transition-colors ${done ? "border-emerald-600 bg-emerald-50 text-emerald-900" : "border-saffron text-navy hover:bg-parchment"}`}>
        {done ? "✓ Done today" : "I did this today"} <span lang="mr" className="text-muted">· {done ? "आज केले" : "आज केले म्हणून नोंदवा"}</span>
      </button>
      {days.length > 0 && <p className="text-sm text-muted">{days.length} day{days.length === 1 ? "" : "s"} practised{streak > 1 ? ` · ${streak}-day streak` : ""}</p>}
    </div>
  );
}
