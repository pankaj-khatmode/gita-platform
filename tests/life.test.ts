import { describe, expect, it, vi } from "vitest";
import { LIFE_SITUATIONS, mergeGuides, validateGuide } from "@/lib/content/guides";
import { scriptIssue } from "@/lib/admin/validation-core";
import { TOPICS } from "@/lib/content/data";
import { nextCard, practiceStreak, localDayKey } from "@/lib/user-store";

vi.mock("server-only", () => ({}));

describe("Gita for Everyday Life content", () => {
  it("has unique slugs and every situation passes full validation (verse refs + IAST checks)", () => {
    expect(LIFE_SITUATIONS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(LIFE_SITUATIONS.map((s) => s.slug)).size).toBe(LIFE_SITUATIONS.length);
    for (const s of LIFE_SITUATIONS) {
      const v = validateGuide("life", s);
      expect(v.ok, `${s.slug}: ${!v.ok && v.error}`).toBe(true);
    }
  });

  it("writes the Marathi fields in Devanagari and cites only verses it lists", () => {
    for (const s of LIFE_SITUATIONS) {
      for (const k of ["titleMr", "promptMr", "reflectionMr", "practiceMr"] as const) expect(scriptIssue(s[k], "mr"), `${s.slug}.${k}`).toBeNull();
      // a verse number mentioned in the reflection must be one of the cited verses (catches drift between text and references)
      const cited = new Set(s.verses.map((v) => v.ref));
      for (const m of s.reflectionEn.matchAll(/\((\d{1,2}\.\d{1,2})(?:[–-](\d{1,2}))?[,)]/g)) {
        expect(cited.has(m[1]), `${s.slug} mentions ${m[1]}`).toBe(true);
      }
    }
  });

  it("topics still validate under the shared guide rules", () => {
    for (const t of TOPICS) expect(validateGuide("topic", t).ok, t.slug).toBe(true);
  });
});

describe("guide validation and merging", () => {
  const base = LIFE_SITUATIONS[0];
  it("rejects a wrong verse for its check phrase, an unknown verse and a bad slug", () => {
    expect(validateGuide("life", { ...base, verses: [{ ref: "2.48", check: "karmaṇyevādhikāraste" }] })).toMatchObject({ ok: false, error: expect.stringMatching(/wrong verse/) });
    expect(validateGuide("life", { ...base, verses: [{ ref: "2.73", check: "karma" }] })).toMatchObject({ ok: false, error: expect.stringMatching(/no such verse/) });
    expect(validateGuide("life", { ...base, slug: "Bad Slug" }).ok).toBe(false);
    expect(validateGuide("life", { ...base, practiceEn: "" }).ok).toBe(false);
  });
  it("overrides by slug, appends new valid guides and ignores invalid rows", () => {
    const merged = mergeGuides("life", LIFE_SITUATIONS, [
      { slug: base.slug, data: { ...base, titleEn: "Edited title" } },
      { slug: "gratitude", data: { ...base, slug: "gratitude", titleEn: "Gratitude" } },
      { slug: "broken", data: { ...base, slug: "broken", verses: [{ ref: "1.1", check: "nonsense" }] } },
    ]);
    expect(merged.find((s) => s.slug === base.slug)?.titleEn).toBe("Edited title");
    expect(merged.some((s) => s.slug === "gratitude")).toBe(true);
    expect(merged.some((s) => s.slug === "broken")).toBe(false);
    expect(merged).toHaveLength(LIFE_SITUATIONS.length + 1);
  });
});

describe("practice streaks and flashcard spacing", () => {
  it("counts consecutive practice days ending today or yesterday", () => {
    const day = (n: number) => localDayKey(Date.now() - n * 86400000);
    expect(practiceStreak([day(0), day(1), day(2)])).toBe(3);
    expect(practiceStreak([day(1), day(2)])).toBe(2);
    expect(practiceStreak([day(3)])).toBe(0);
  });
  it("moves cards up Leitner boxes on success and back to box 1 on a miss", () => {
    const t = 1_000_000;
    const a = nextCard(undefined, true, t);
    expect(a).toMatchObject({ box: 1, seen: 1, correct: 1, due: t + 86400000 });
    const b = nextCard(a, true, t);
    expect(b.box).toBe(2);
    const c = nextCard({ ...b, box: 5 }, true, t);
    expect(c.box).toBe(5);
    const d = nextCard(c, false, t);
    expect(d).toMatchObject({ box: 1, due: t + 600000 });
  });
});
