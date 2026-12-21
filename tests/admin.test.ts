import { describe, expect, it } from "vitest";
import {
  audioFileIssue, audioInput, dayInput, editionInput, parseWordMeanings, questionInput, roleInput, scriptIssue, translationInput,
} from "@/lib/admin/validation";

describe("admin validation", () => {
  it("accepts a valid translation and rejects unknown verses / empty text", () => {
    expect(translationInput.safeParse({ ref: "2.47", edition_id: "x", kind: "translation", body: "Text" }).success).toBe(true);
    expect(translationInput.safeParse({ ref: "2.73", edition_id: "x", kind: "translation", body: "Text" }).success).toBe(false);
    expect(translationInput.safeParse({ ref: "19.1", edition_id: "x", kind: "translation", body: "Text" }).success).toBe(false);
    expect(translationInput.safeParse({ ref: "2.47", edition_id: "x", kind: "translation", body: "   " }).success).toBe(false);
    expect(translationInput.safeParse({ ref: "13.0", edition_id: "x", kind: "translation", body: "t" }).success).toBe(true);
  });

  it("checks the script matches the language", () => {
    expect(scriptIssue("कर्म करत राहा", "mr")).toBeNull();
    expect(scriptIssue("keep acting", "mr")).toMatch(/Devanagari/);
    expect(scriptIssue("कर्म", "en")).toMatch(/Latin/);
  });

  it("parses word meanings, with errors and sandhi warnings", () => {
    const ok = parseWordMeanings("karmaṇi | in action | कर्मात\nadhikāraḥ | right | अधिकार", "2.47");
    expect(ok.errors).toEqual([]);
    expect(ok.rows).toHaveLength(2);
    expect(ok.warnings).toEqual([]);
    const bad = parseWordMeanings("karmaṇi | in action\nकर्म | x | y\nzzzq | nonsense | काही", "2.47");
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);
    expect(bad.warnings.some((w) => w.includes("zzzq"))).toBe(true);
  });

  it("validates audio metadata and files", () => {
    const base = { kind: "sanskrit", artist: "Reciter", license: "CC BY 4.0", storage_path: "verses/2.47/sanskrit-1700000000000.mp3", rights_confirmed: "yes" };
    expect(audioInput.safeParse({ ...base, ref: "2.47" }).success).toBe(true);
    expect(audioInput.safeParse({ ...base, ref: "2.47", rights_confirmed: "" }).success).toBe(false);
    expect(audioInput.safeParse({ ...base, ref: "2.99" }).success).toBe(false);
    expect(audioInput.safeParse({ ...base, ref: "2.47", license: "" }).success).toBe(false);
    expect(audioInput.safeParse({ ...base, ref: "2.47", storage_path: "../etc/passwd" }).success).toBe(false);
    expect(audioInput.safeParse({ ...base, kind: "chapter", storage_path: "chapters/2/chapter-1.mp3" }).success).toBe(false);
    expect(audioInput.safeParse({ ...base, kind: "chapter", chapter: 2, storage_path: "chapters/2/chapter-1.mp3" }).success).toBe(true);
    expect(audioFileIssue({ type: "audio/mpeg", size: 1000 })).toBeNull();
    expect(audioFileIssue({ type: "video/mp4", size: 1000 })).toMatch(/Unsupported/);
    expect(audioFileIssue({ type: "audio/mpeg", size: 30 * 1024 * 1024 })).toMatch(/25 MB/);
  });

  it("validates daily overrides, editions, quiz questions and roles", () => {
    expect(dayInput.safeParse({ day: "2026-12-25", ref: "4.7" }).success).toBe(true);
    expect(dayInput.safeParse({ day: "25-12-2026", ref: "4.7" }).success).toBe(false);
    expect(editionInput.safeParse({ id: "telang-1882-en", title: "Telang", author: "K. T. Telang", lang: "en", license: "Public domain", license_status: "public_domain" }).success).toBe(true);
    expect(editionInput.safeParse({ id: "Bad ID", title: "x", author: "x", lang: "en", license: "x", license_status: "public_domain" }).success).toBe(false);
    const q = { quiz_id: 1, prompt_en: "Who speaks 2.47?", options: ["Kṛṣṇa", "Arjuna"], answer_index: 0, ref: "2.47" };
    expect(questionInput.safeParse(q).success).toBe(true);
    expect(questionInput.safeParse({ ...q, answer_index: 2 }).success).toBe(false);
    expect(questionInput.safeParse({ ...q, options: ["A", "a"] }).success).toBe(false);
    expect(roleInput.safeParse({ email: "x@example.com", role: "editor" }).success).toBe(true);
    expect(roleInput.safeParse({ email: "x@example.com", role: "owner" }).success).toBe(false);
  });
});
