/**
 * Topics and everyday-life situations ("guides"): repository JSON, optionally overridden by published rows
 * from the admin dashboard. Pure and client-safe. Every verse reference must exist AND contain its IAST check
 * phrase, so neither an editor's typo nor a hallucination can attach a guide to the wrong verse.
 */
import { z } from "zod";
import lifeJson from "../../../content/life.json";
import { TOPICS, getVerseByRef } from "./data";
import type { GuideVerse, LifeSituation, Topic } from "./types";

export const LIFE_SITUATIONS = (lifeJson as { situations: LifeSituation[] }).situations;

const slug = z.string().regex(/^[a-z0-9-]{2,60}$/, "Slug: lowercase letters, digits and hyphens");
const text = (max: number) => z.string().trim().min(1).max(max);
const verseList = z.array(z.object({ ref: z.string().trim(), check: z.string().trim().min(3, "Each verse needs a check phrase (3+ letters of its IAST)") }))
  .min(1, "At least one verse").max(12);

export function verseIssue(v: GuideVerse): string | null {
  const verse = getVerseByRef(v.ref);
  if (!verse) return `${v.ref}: no such verse`;
  if (!verse.iast.join(" ").includes(v.check)) return `${v.ref}: the check phrase “${v.check}” is not in this verse's IAST — wrong verse?`;
  return null;
}

export const lifeSchema = z.object({
  slug, icon: z.string().max(4).optional(),
  titleEn: text(120), titleMr: text(120), promptEn: text(200), promptMr: text(200),
  verses: verseList,
  reflectionEn: text(3000), reflectionMr: text(3000), practiceEn: text(1000), practiceMr: text(1000),
});
export const topicSchema = z.object({
  slug, titleEn: text(120), titleMr: text(120), descriptionEn: text(500), descriptionMr: text(500),
  keywords: z.array(z.string().trim().min(1).max(40)).max(30), verses: verseList,
});

/** Validates a guide, including every verse check. Returns the parsed value or the first problem. */
export function validateGuide(kind: "life", data: unknown): { ok: true; value: LifeSituation } | { ok: false; error: string };
export function validateGuide(kind: "topic", data: unknown): { ok: true; value: Topic } | { ok: false; error: string };
export function validateGuide(kind: "life" | "topic", data: unknown) {
  const parsed = (kind === "life" ? lifeSchema : topicSchema).safeParse(data);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { ok: false, error: `${i?.path.join(".") || "guide"}: ${i?.message}` };
  }
  for (const v of parsed.data.verses) {
    const issue = verseIssue(v);
    if (issue) return { ok: false, error: issue };
  }
  return { ok: true, value: parsed.data };
}

/** Repository entries with published overrides applied (same slug replaces; new slugs are appended). Invalid rows are skipped. */
export function mergeGuides<T extends { slug: string }>(kind: "life" | "topic", base: T[], rows: { slug: string; data: unknown }[]): T[] {
  const out = new Map(base.map((b) => [b.slug, b]));
  for (const r of rows) {
    const v = kind === "life" ? validateGuide("life", r.data) : validateGuide("topic", r.data);
    if (v.ok && v.value.slug === r.slug) out.set(r.slug, v.value as unknown as T);
  }
  return [...out.values()];
}

export const baseGuides = { life: LIFE_SITUATIONS, topic: TOPICS };
