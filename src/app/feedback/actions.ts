"use server";
import { headers } from "next/headers";
import { feedbackInput, type FeedbackState } from "@/lib/feedback";
import { rateLimit } from "@/lib/rate-limit";
import { serviceClient } from "@/lib/supabase/server";
import { sessionClient } from "@/lib/supabase/session";

/**
 * Public: a reader reports a problem. Validated, rate-limited per IP, written with the service role
 * (readers have no insert permission of their own), linked to the reader's account when signed in.
 */
export async function submitFeedback(_prev: FeedbackState, fd: FormData): Promise<FeedbackState> {
  if (String(fd.get("website") ?? "")) return { ok: true, message: "Thank you." }; // honeypot: bots fill every field
  const parsed = feedbackInput.safeParse(Object.fromEntries(["kind", "ref", "message", "contact", "page"].map((k) => [k, String(fd.get(k) ?? "")])));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const rl = rateLimit(`feedback:${ip}`, Number(process.env.FEEDBACK_RATE_LIMIT_PER_HOUR ?? 6), 3600_000);
  if (!rl.ok) return { ok: false, message: `Too many reports from this connection. Please try again in ${Math.ceil(rl.retryAfterSec / 60)} minutes.` };
  const db = serviceClient();
  if (!db) return { ok: false, message: "Reports cannot be stored yet because the database is not connected. Please try again later." };
  let userId: string | null = null;
  try {
    const s = await sessionClient();
    userId = (await s?.auth.getUser())?.data.user?.id ?? null;
  } catch { /* anonymous */ }
  const d = parsed.data;
  const { error } = await db.from("feedback").insert({
    kind: d.kind, ref: d.ref || null, message: d.message, contact: d.contact || null, page: d.page || null, user_id: userId,
  });
  if (error) return { ok: false, message: "Sorry, the report could not be saved. Please try again." };
  return { ok: true, message: "Thank you — an editor will check this against the Sanskrit and the sources." };
}
