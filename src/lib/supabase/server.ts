import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { AskResult } from "@/lib/ai/answer";
import { SUPABASE_URL } from "./config";

/** Service-role client for server-side writes (AI usage log). Never import from client code. */
export function serviceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}

export async function logAiConversation({ question, result, userId }: { question: string; result: AskResult; userId?: string }) {
  const db = serviceClient();
  if (!db) return;
  await db.from("ai_conversations").insert({
    user_id: userId ?? null,
    question,
    answer: result.answer ?? { notice: result.notice },
    cited_refs: result.citedRefs,
    model: result.mode === "ai" ? (result.model ?? null) : null,
    input_tokens: result.usage?.input ?? null,
    output_tokens: result.usage?.output ?? null,
  });
}

/** Number of AI-generated answers logged since 00:00 UTC today (null when the database is not connected). */
export async function aiAnswersToday(): Promise<number | null> {
  const db = serviceClient();
  if (!db) return null;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count, error } = await db.from("ai_conversations").select("id", { count: "exact", head: true }).not("model", "is", null).gte("created_at", start.toISOString());
  return error ? null : (count ?? 0);
}
