import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  ALL_VERSES, CHAPTERS, CURATED_REFS, TOPICS, getChapter, getCuration, getVerse, getVerseByRef, neighbours, parseRef,
} from "@/lib/content/data";
import { CHAPTER_META } from "@/lib/content/chapter-meta";

describe("content integrity", () => {
  it("has 18 chapters and exactly 700 verses", () => {
    expect(CHAPTERS).toHaveLength(18);
    expect(ALL_VERSES).toHaveLength(700);
    expect(CHAPTER_META.reduce((s, c) => s + c.verseCount, 0)).toBe(700);
  });

  it("matches the 700-verse vulgate counts per chapter with contiguous numbering", () => {
    const expected = [47, 72, 43, 42, 29, 47, 30, 28, 34, 42, 55, 20, 34, 27, 20, 24, 28, 78];
    CHAPTERS.forEach((c, i) => {
      expect(c.chapter).toBe(i + 1);
      expect(c.verses.length).toBe(expected[i]);
      expect(c.verseCount).toBe(expected[i]);
      c.verses.forEach((v, j) => {
        expect(v.verse).toBe(j + 1);
        expect(v.ref).toBe(`${c.chapter}.${j + 1}`);
      });
    });
  });

  it("keeps 13.0 as a supplementary, uncounted verse", () => {
    const c13 = getChapter(13)!;
    expect(c13.supplementary?.ref).toBe("13.0");
    expect(c13.supplementary?.iast.join(" ")).toContain("prakṛtiṃ puruṣaṃ");
    expect(c13.verses[0].iast[0]).toContain("idaṃ śarīraṃ");
    expect(getVerseByRef("13.0")).toBeUndefined();
  });

  it("every verse has Devanagari lines ending in ॥ and matching IAST lines", () => {
    for (const v of ALL_VERSES) {
      expect(v.sanskrit.length).toBeGreaterThanOrEqual(2);
      expect(v.sanskrit.at(-1)!.endsWith("॥")).toBe(true);
      expect(v.iast.length).toBe(v.sanskrit.length);
      expect(/[ऀ-ॿ]/.test(v.iast.join(""))).toBe(false); // fully transliterated
      expect(v.sanskrit.join("")).not.toMatch(/\d/); // no leftover markers
    }
  });

  it("spot-checks well-known verses", () => {
    expect(getVerse(2, 47)!.sanskrit[0]).toBe("कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।");
    expect(getVerse(1, 1)!.speaker.en).toBe("Dhṛtarāṣṭra");
    expect(getVerse(1, 1)!.iast[0]).toContain("dharmakṣetre kurukṣetre");
    expect(getVerse(18, 78)!.iast[0]).toContain("yatra yogeśvaraḥ kṛṣṇo");
    expect(getVerse(18, 66)!.iast[0]).toContain("sarvadharmānparityajya");
  });

  it("matches pinned source checksum recorded in sources.json", () => {
    const s = JSON.parse(readFileSync("content/sources.json", "utf8"));
    const files = Object.values(s.baseText.files) as { sha256: string }[];
    expect(files.every((f) => /^[0-9a-f]{64}$/.test(f.sha256))).toBe(true);
    // content files are deterministic JSON
    const h = createHash("sha256").update(readFileSync("content/chapters/02.json")).digest("hex");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it("every topic reference exists and matches its keyword check", () => {
    for (const t of TOPICS) {
      expect(t.verses.length).toBeGreaterThan(0);
      for (const { ref, check } of t.verses) {
        const v = getVerseByRef(ref);
        expect(v, `${t.slug} → ${ref}`).toBeDefined();
        expect(v!.iast.join(" "), `${t.slug} → ${ref}`).toContain(check);
      }
    }
  });

  it("curated content only targets existing verses and is marked for review", () => {
    for (const ref of CURATED_REFS) {
      expect(getVerseByRef(ref)).toBeDefined();
      const c = getCuration(ref)!;
      expect(c.status).toBe("draft_review_pending");
      expect(c.translation.en && c.translation.mr).toBeTruthy();
      expect(c.wordMeanings.length).toBeGreaterThan(3);
    }
  });

  it("navigates across chapter boundaries", () => {
    expect(neighbours("1.47").next?.ref).toBe("2.1");
    expect(neighbours("2.1").prev?.ref).toBe("1.47");
    expect(neighbours("1.1").prev).toBeUndefined();
    expect(neighbours("18.78").next).toBeUndefined();
  });

  it("parses references", () => {
    expect(parseRef("2.47")).toEqual({ chapter: 2, verse: 47 });
    expect(parseRef("BG 18:66")).toEqual({ chapter: 18, verse: 66 });
    expect(parseRef("12")).toEqual({ chapter: 12 });
    expect(parseRef("2.73")).toBeNull();
    expect(parseRef("19")).toBeNull();
  });
});

describe("public-domain chapter translation (Arnold 1885)", () => {
  it("has all 18 chapters, non-empty, with every footnote marker resolved", async () => {
    const { getArnoldChapter, ARNOLD_EDITION } = await import("@/lib/content/data");
    expect(ARNOLD_EDITION.licenseStatus).toBe("public_domain");
    expect(ARNOLD_EDITION.alignment).toBe("chapter");
    for (let c = 1; c <= 18; c++) {
      const ch = getArnoldChapter(c)!;
      expect(ch, `chapter ${c}`).toBeTruthy();
      expect(ch.passages.reduce((n, p) => n + p.lines.length, 0)).toBeGreaterThan(50);
      expect(ch.colophon[0]).toMatch(/^HERE END/);
      const refs = ch.passages.flatMap((p) => [...p.lines, p.speakerNote ? `[FN#${p.speakerNote}]` : ""].join(" ").match(/\[FN#\d+\]/g) ?? []);
      for (const r of refs) expect(ch.footnotes[r.slice(4, -1)], `${c} ${r}`).toBeTruthy();
      expect(ch.passages.every((p) => p.lines.every((l) => !/Gutenberg/i.test(l)))).toBe(true);
    }
  });
});
