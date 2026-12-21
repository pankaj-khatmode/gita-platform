import { describe, expect, it } from "vitest";
import { dailyVerseIndex, dateKeyIST, permutation, previousDateKeys } from "@/lib/daily";
import { fold, search } from "@/lib/search";
import { generateQuiz } from "@/lib/quiz";
import { matchTopics, retrieve } from "@/lib/ai/retrieve";
import { validateCitations, type Answer } from "@/lib/ai/schema";
import { ALL_VERSES } from "@/lib/content/data";
import { rateLimit } from "@/lib/rate-limit";

describe("daily verse", () => {
  it("is a permutation: 700 consecutive days never repeat a verse", () => {
    const p = permutation(0);
    expect(new Set(p).size).toBe(700);
    const days = Array.from({ length: 700 }, (_, i) => new Date(Date.UTC(2026, 0, 1) + i * 86400000).toISOString().slice(0, 10));
    expect(new Set(days.map(dailyVerseIndex)).size).toBe(700);
  });
  it("is deterministic and uses IST day boundaries", () => {
    expect(dailyVerseIndex("2026-12-21")).toBe(dailyVerseIndex("2026-12-21"));
    expect(dateKeyIST(new Date("2026-12-21T19:00:00Z"))).toBe("2026-12-22"); // 00:30 IST
    expect(previousDateKeys("2026-01-03", 5)).toEqual(["2026-01-02", "2026-01-01"]);
  });
});

describe("search", () => {
  it("folds diacritics and common spellings", () => {
    expect(fold("Karmaṇyevādhikāraste")).toBe(fold("karmanyevadhikaraste"));
    expect(fold("Kṛṣṇa")).toBe(fold("krishna"));
  });
  it("finds verses by reference, IAST without diacritics, Devanagari, English and topic", () => {
    expect(search("2.47").hits[0].ref).toBe("2.47");
    expect(search("karmanye vadhikaraste").hits[0].ref).toBe("2.47");
    expect(search("कर्मण्येवाधिकारस्ते").hits[0].ref).toBe("2.47");
    expect(search("dharmakshetre").hits.map((h) => h.ref)).toContain("1.1");
    expect(search("practice and dispassion").hits.map((h) => h.ref)).toContain("6.35");
    const anger = search("anger");
    expect(anger.topics.map((t) => t.slug)).toContain("anger");
    expect(anger.hits.map((h) => h.ref)).toEqual(expect.arrayContaining(["2.62", "2.63"]));
    expect(search("क्रोध").topics.map((t) => t.slug)).toContain("anger");
  });
  it("finds chapters by name", () => {
    expect(search("bhakti").chapters).toContain(12);
    expect(search("chapter 12").direct).toEqual({ chapter: 12 });
  });
  it("returns nothing for empty and gibberish queries", () => {
    expect(search("").hits).toHaveLength(0);
    expect(search("zzqqxx").hits).toHaveLength(0);
  });
});

describe("quiz", () => {
  for (const level of ["beginner", "intermediate", "advanced"] as const) {
    it(`${level}: valid, answerable questions`, () => {
      const qs = generateQuiz(level, 42, 10);
      expect(qs).toHaveLength(10);
      for (const q of qs) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    });
  }
  it("chapter mode stays inside the chapter", () => {
    const qs = generateQuiz("intermediate", 7, 8, 6);
    expect(qs.length).toBe(8);
    for (const q of qs) if (q.ref) expect(q.ref.startsWith("6.")).toBe(true);
  });
  it("fill-in-the-blank answers really come from the verse", () => {
    for (const q of generateQuiz("advanced", 3, 12).filter((q) => q.kind === "fill_blank")) {
      const v = ALL_VERSES.find((x) => x.ref === q.ref)!;
      expect(v.iast.join(" ")).toContain(q.options[q.answer]);
    }
  });
});

describe("assistant retrieval & citation validation", () => {
  it("maps everyday questions to topics", () => {
    expect(matchTopics("How do I manage anger?")[0].slug).toBe("anger");
    expect(matchTopics("How can I control overthinking?").map((t) => t.slug)).toContain("self-control");
    expect(matchTopics("मला राग खूप येतो").map((t) => t.slug)).toContain("anger");
  });
  it("retrieves only existing verses, honouring explicit references", () => {
    const c = retrieve("Explain 2.47 please");
    expect(c[0].verse.ref).toBe("2.47");
    expect(retrieve("What is the meaning of the soul?").map((x) => x.verse.ref)).toContain("2.20");
    expect(retrieve("Explain 19.99")).toHaveLength(0);
  });
  it("drops citations the model invented", () => {
    const candidates = retrieve("How do I manage anger?");
    const fake: Answer = {
      language: "en", understanding: "", explanation: "", examples: [], application: [], noVerifiedVerse: false, caveat: null,
      citations: [
        { ref: "2.63", relevance: "", meaningEn: "", meaningMr: "" },
        { ref: "19.1", relevance: "", meaningEn: "", meaningMr: "" },
        { ref: "9.26", relevance: "", meaningEn: "", meaningMr: "" },
      ],
    };
    const { answer, dropped } = validateCitations(fake, candidates);
    expect(answer.citations.map((c) => c.ref)).toEqual(["2.63"]);
    expect(dropped).toEqual(["19.1", "9.26"]);
  });
});

describe("rate limit", () => {
  it("blocks after the limit within a window", () => {
    const k = "t" + Math.random();
    expect(rateLimit(k, 2, 1000, 0).ok).toBe(true);
    expect(rateLimit(k, 2, 1000, 1).ok).toBe(true);
    expect(rateLimit(k, 2, 1000, 2).ok).toBe(false);
    expect(rateLimit(k, 2, 1000, 1001).ok).toBe(true);
  });
});

import { chapterProgress, computeStreak } from "@/lib/user-store";
describe("user progress helpers", () => {
  const day = 86400000;
  const t0 = new Date(2026, 11, 21, 12).getTime();
  it("computes reading streaks", () => {
    const a = (d: number) => ({ ref: "1.1", kind: "read" as const, at: t0 - d * day });
    expect(computeStreak([a(0), a(1), a(2), a(4)], t0)).toBe(3);
    expect(computeStreak([a(1), a(2)], t0)).toBe(2);
    expect(computeStreak([a(3)], t0)).toBe(0);
  });
  it("computes chapter completion", () => {
    const acts = Array.from({ length: 3 }, (_, i) => ({ ref: `1.${i + 1}`, kind: "read" as const, at: t0 }));
    const p = chapterProgress(acts, [3, 5]);
    expect(p[0]).toMatchObject({ read: 3, complete: true });
    expect(p[1]).toMatchObject({ read: 0, complete: false });
  });
});

describe("proxy chapter/verse validation", () => {
  it("accepts real chapters and verses only", async () => {
    const { chapterPathExists } = await import("@/proxy");
    expect(chapterPathExists("/chapters/2")).toBe(true);
    expect(chapterPathExists("/chapters/2/72")).toBe(true);
    expect(chapterPathExists("/chapters/18/78")).toBe(true);
    expect(chapterPathExists("/chapters/2/73")).toBe(false);
    expect(chapterPathExists("/chapters/19")).toBe(false);
    expect(chapterPathExists("/chapters/0")).toBe(false);
    expect(chapterPathExists("/chapters/13/0")).toBe(false);
    expect(chapterPathExists("/chapters/abc")).toBe(false);
    expect(chapterPathExists("/chapters/2/47/extra")).toBe(true); // left to the router (404s normally)
  });
});
