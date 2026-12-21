import type { Metadata } from "next";
import { CHAPTERS } from "@/lib/content";
import { supabaseConfigured } from "@/lib/supabase/config";
import { DashboardClient } from "./DashboardClient";

export const metadata: Metadata = { title: "My Journey", robots: { index: false } };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl text-navy">My Journey <span lang="mr" className="text-2xl text-muted">· माझा प्रवास</span></h1>
      <div className="mt-8">
        <DashboardClient verseCounts={CHAPTERS.map((c) => c.verseCount)} chapterNames={CHAPTERS.map((c) => c.nameIast)} authEnabled={supabaseConfigured()} />
      </div>
    </div>
  );
}
