import type { Metadata } from "next";
import { ALL_VERSES, AUDIO_TRACKS, CHAPTERS, CURATED_REFS, TOPICS } from "@/lib/content";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminPage() {
  const rows: [string, string | number, string][] = [
    ["Chapters", CHAPTERS.length, CHAPTERS.length === 18 ? "ok" : "error"],
    ["Verses", ALL_VERSES.length, ALL_VERSES.length === 700 ? "ok" : "error"],
    ["Verses with draft study notes", CURATED_REFS.length, "review"],
    ["Verses awaiting translation", 700 - CURATED_REFS.length, "todo"],
    ["Audio tracks", AUDIO_TRACKS.length, AUDIO_TRACKS.length ? "ok" : "todo"],
    ["Topics", TOPICS.length, "ok"],
    ["Accounts / database", supabaseConfigured() ? "connected" : "not configured", supabaseConfigured() ? "ok" : "todo"],
    ["AI assistant", process.env.ANTHROPIC_API_KEY ? "configured" : "no API key", process.env.ANTHROPIC_API_KEY ? "ok" : "todo"],
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">Content status</h1>
      <p className="mt-2 text-muted">Read-only overview. The editing dashboard (translations, word meanings, audio upload, daily-verse override, quiz and user management, AI usage review) is Phase 11 and requires Supabase with an admin role.</p>
      <table className="mt-6 w-full text-left text-sm">
        <tbody>{rows.map(([k, v, s]) => (
          <tr key={k} className="border-b border-sand"><th className="py-2 font-medium">{k}</th><td>{v}</td><td><span className={`rounded px-2 py-0.5 text-xs ${s === "ok" ? "bg-emerald-50 text-emerald-900" : s === "error" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>{s}</span></td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
