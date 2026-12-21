import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { AdminLoading, PageTitle, gate, when } from "../_ui";

export const metadata: Metadata = { title: "AI usage", robots: { index: false } };

type Conv = { id: string; question: string; cited_refs: string[]; model: string | null; input_tokens: number | null; output_tokens: number | null; created_at: string; answer: { understanding?: string; noVerifiedVerse?: boolean; notice?: string } };

async function Usage() {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data } = await ctx.db.from("ai_conversations").select("id, question, cited_refs, model, input_tokens, output_tokens, created_at, answer").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Conv[];
  const ai = rows.filter((r) => r.model);
  const sum = (k: "input_tokens" | "output_tokens") => ai.reduce((n, r) => n + (r[k] ?? 0), 0);
  const noVerse = rows.filter((r) => r.answer?.noVerifiedVerse).length;
  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-4">
        {[["Questions (latest 200)", rows.length], ["Answered by AI", ai.length], ["Input / output tokens", `${sum("input_tokens").toLocaleString()} / ${sum("output_tokens").toLocaleString()}`], ["No matching verse", noVerse]].map(([k, v]) => (
          <li key={k} className="rounded-lg border border-sand bg-white/80 p-3"><p className="text-xl font-semibold text-navy">{v}</p><p className="text-sm text-muted">{k}</p></li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Multiply tokens by your model&apos;s current price (see the Anthropic pricing page) to estimate cost. Retrieval-only answers (no API key, rate limit, or errors) cost nothing.</p>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">When</th><th>Question</th><th>Cited</th><th>Mode</th><th>Tokens</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-sand/60 align-top">
              <td className="py-2 pr-2 whitespace-nowrap text-xs">{when(r.created_at)}</td>
              <td className="pr-2">{r.question}</td>
              <td className="pr-2">{r.cited_refs.map((c) => <Link key={c} className="mr-1 underline" href={`/chapters/${c.replace(".", "/")}`}>{c}</Link>)}</td>
              <td className="pr-2">{r.model ? "AI" : "retrieval only"}</td>
              <td className="text-xs">{r.input_tokens ?? "–"} / {r.output_tokens ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function AiAdminPage() {
  return (
    <div>
      <PageTitle sub="Questions asked to the assistant, the verses it cited, and token usage.">AI usage</PageTitle>
      <Suspense fallback={<AdminLoading />}><Usage /></Suspense>
    </div>
  );
}
