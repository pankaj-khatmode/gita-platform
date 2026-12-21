"use client";
import { useUserData } from "@/lib/user-store";

export function ChapterProgressBadge({ chapter, total }: { chapter: number; total: number }) {
  const { activity } = useUserData();
  const read = new Set(activity.filter((a) => a.kind === "read" && a.ref.startsWith(`${chapter}.`)).map((a) => a.ref)).size;
  if (!read) return null;
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs text-emerald-900">
      {read === total ? "Completed" : `Read ${read}/${total}`}
    </span>
  );
}
