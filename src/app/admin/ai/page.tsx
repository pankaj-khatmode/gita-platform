import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { AdminLoading, Flash, PageTitle, gate, input, label, when } from "../_ui";
import { Submit } from "../_client";
import { saveAiSettings } from "../actions";
import { AI_MODELS, parseAiSettings } from "@/lib/ai/settings";

export const metadata: Metadata = { title: "AI assistant", robots: { index: false } };

type Conv = { id: string; question: string; cited_refs: string[]; model: string | null; input_tokens: number | null; output_tokens: number | null; created_at: string; answer: { understanding?: string; noVerifiedVerse?: boolean; notice?: string } };

async function Usage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const { data: stored } = await ctx.db.from("app_settings").select("value, updated_at").eq("key", "ai").maybeSingle();
  const st = parseAiSettings(stored?.value);
  const keySet = Boolean(process.env.ANTHROPIC_API_KEY);
  const { data } = await ctx.db.from("ai_conversations").select("id, question, cited_refs, model, input_tokens, output_tokens, created_at, answer").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Conv[];
  const ai = rows.filter((r) => r.model);
  const sum = (k: "input_tokens" | "output_tokens") => ai.reduce((n, r) => n + (r[k] ?? 0), 0);
  const noVerse = rows.filter((r) => r.answer?.noVerifiedVerse).length;
  return (
    <>
      <Flash searchParams={searchParams} />
      <section aria-labelledby="ai-settings" className="mb-8 rounded-lg border border-sand bg-white/80 p-4">
        <h2 id="ai-settings" className="font-serif text-xl text-navy">Settings</h2>
        <p className="mt-1 text-sm text-muted">
          API key: {keySet ? "configured on the server" : "not configured — the assistant shows verified verses only (no cost)"}.
          {stored?.updated_at ? ` Last saved ${when(stored.updated_at)}.` : " Using defaults (never saved)."}
          {" "}Whatever is chosen here, answers may cite only verses retrieved from the verified database.
        </p>
        <form action={saveAiSettings} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm text-navy sm:col-span-2">
            <input type="checkbox" name="enabled" defaultChecked={st.enabled} /> AI explanations switched on
          </label>
          <label className={label}>Model
            <select name="model" defaultValue={st.model} className={input}>
              {AI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          <label className={label}>Effort (thinking depth)
            <select name="effort" defaultValue={st.effort} className={input}>
              <option value="low">Low — fastest, cheapest</option><option value="medium">Medium</option><option value="high">High — slowest</option>
            </select>
          </label>
          <label className={label}>Answer length
            <select name="length" defaultValue={st.length} className={input}>
              <option value="short">Short</option><option value="standard">Standard</option><option value="detailed">Detailed</option>
            </select>
          </label>
          <label className={label}>Max output tokens per answer (2000–16000)
            <input type="number" name="maxTokens" min={2000} max={16000} step={500} defaultValue={st.maxTokens} className={input} />
          </label>
          <label className={label}>AI answers per day, whole site (0 = no cap)
            <input type="number" name="dailyLimit" min={0} max={100000} defaultValue={st.dailyLimit} className={input} />
          </label>
          <label className={label}>Questions per visitor per hour
            <input type="number" name="perVisitorHourly" min={1} max={500} defaultValue={st.perVisitorHourly} className={input} />
          </label>
          <div className="sm:col-span-2"><Submit>Save AI settings</Submit></div>
        </form>
      </section>
      <h2 className="mb-3 font-serif text-xl text-navy">Usage</h2>
      <ul className="grid gap-3 sm:grid-cols-4">
        {[["Questions (latest 200)", rows.length], ["Answered by AI", ai.length], ["Input / output tokens", `${sum("input_tokens").toLocaleString()} / ${sum("output_tokens").toLocaleString()}`], ["No matching verse", noVerse]].map(([k, v]) => (
          <li key={k} className="rounded-lg border border-sand bg-white/80 p-3"><p className="text-xl font-semibold text-navy">{v}</p><p className="text-sm text-muted">{k}</p></li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Multiply tokens by your model&apos;s current price (see the Anthropic pricing page) to estimate cost. Retrieval-only answers (no API key, rate limit, or errors) cost nothing.</p>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr className="border-b border-sand"><th className="py-2">When</th><th>Question</th><th>Cited</th><th>Model</th><th>Tokens</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-sand/60 align-top">
              <td className="py-2 pr-2 whitespace-nowrap text-xs">{when(r.created_at)}</td>
              <td className="pr-2">{r.question}</td>
              <td className="pr-2">{r.cited_refs.map((c) => <Link key={c} className="mr-1 underline" href={`/chapters/${c.replace(".", "/")}`}>{c}</Link>)}</td>
              <td className="pr-2">{r.model ?? "retrieval only"}</td>
              <td className="text-xs">{r.input_tokens ?? "–"} / {r.output_tokens ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function AiAdminPage(props: PageProps<"/admin/ai">) {
  return (
    <div>
      <PageTitle sub="Configure the assistant, and review questions, cited verses and token usage.">AI assistant</PageTitle>
      <Suspense fallback={<AdminLoading />}><Usage searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
