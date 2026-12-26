import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";
import { ask } from "@/lib/ai/answer";
import { getCuration } from "@/lib/content";
import type { Verse } from "@/lib/content";
import { rateLimit } from "@/lib/rate-limit";
import { aiAnswersToday, logAiConversation } from "@/lib/supabase/server";
import { parseAiSettings } from "@/lib/ai/settings";
import { getStoredAiSettings } from "@/lib/content/published";

const Body = z.object({ question: z.string().trim().min(3).max(1000) });

const versePayload = (v: Verse) => {
  const c = getCuration(v.ref);
  return {
    ref: v.ref, chapter: v.chapter, verse: v.verse, speaker: v.speaker.en, sanskrit: v.sanskrit, iast: v.iast,
    translation: c ? { en: c.translation.en, mr: c.translation.mr, status: c.status } : null,
  };
};

export async function POST(req: Request) {
  const settings = parseAiSettings(await getStoredAiSettings());
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
  const rl = rateLimit(`ask:${ip}`, Number(process.env.ASK_RATE_LIMIT_PER_HOUR ?? settings.perVisitorHourly), 3600_000);
  if (!rl.ok) {
    return Response.json({ error: "Too many questions. Please try again later." }, { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  }
  let parsed;
  try {
    parsed = Body.safeParse(await req.json());
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!parsed.success) return Response.json({ error: "Please enter a question between 3 and 1000 characters." }, { status: 400 });

  try {
    const used = settings.enabled && settings.dailyLimit > 0 ? await aiAnswersToday().catch(() => null) : null;
    const r = await ask(parsed.data.question, settings, { overDailyLimit: used !== null && used >= settings.dailyLimit });
    const byRef = new Map(r.candidates.map((c) => [c.verse.ref, c.verse]));
    await logAiConversation({ question: parsed.data.question, result: r }).catch(() => undefined);
    return Response.json({
      mode: r.mode,
      notice: r.notice ?? null,
      answer: r.answer,
      verses: Object.fromEntries(r.citedRefs.map((ref) => [ref, versePayload(byRef.get(ref)!)])),
      related: r.candidates.filter((c) => !r.citedRefs.includes(c.verse.ref)).map((c) => ({ ref: c.verse.ref, reasons: c.reasons })),
      droppedRefs: r.droppedRefs,
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "The assistant is busy. Please try again shortly." }, { status: 503 });
    if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "The assistant is misconfigured (invalid API key)." }, { status: 503 });
    if (e instanceof Anthropic.APIError) return Response.json({ error: "The assistant is temporarily unavailable." }, { status: 502 });
    console.error("ask failed", e);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
