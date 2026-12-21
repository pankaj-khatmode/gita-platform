/**
 * Import of a complete public-domain English translation, shown chapter by chapter:
 *   Sir Edwin Arnold, "The Song Celestial" (1885). Arnold died in 1904, so it is public domain worldwide.
 *
 *   npx tsx scripts/import-arnold.ts --download        (fetches Project Gutenberg eBook #2388)
 *   npx tsx scripts/import-arnold.ts <path-to-pg2388.txt>
 *
 * It is a free blank-verse poetic rendering, NOT verse-by-verse, so it is never attached to an
 * individual shloka. The Project Gutenberg header and licence are removed, and the "Project
 * Gutenberg" trademark is not used for the text, as that licence allows for public-domain works.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { CHAPTER_META } from "../src/lib/content/chapter-meta";

const URL = "https://www.gutenberg.org/cache/epub/2388/pg2388.txt";
const PINNED = "85b22401a9d256179f9a2e407215eb516da9b8213f23c32e03d66709d839a9e0";
const ROMAN = ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII"];
const SPEAKER = /^(Krishna|Arjuna|Sanjaya|Dhritirashtra)[.:](\[FN#\d+\])?$/;

/** Typos in the e-text, corrected and recorded in the output. */
const CORRECTIONS = [
  { find: "Krishna.[FN#l6]", replace: "Krishna.[FN#16]", why: "Footnote marker typed with the letter l instead of 1 (chapter 10)." },
  { find: ".    .    .    .    .    .    .    .    .    .    .    .    .    . [FN#14]", replace: ".    .    .    .    .    .    .    .    .    .    .    .    .    . [FN#15]", why: "Footnote 14 used twice; the omission mark in chapter 8 refers to footnote 15 (\"I have discarded ten lines…\")." },
];

async function load(arg?: string): Promise<Buffer> {
  const buf = !arg || arg === "--download"
    ? Buffer.from(await (await fetch(URL, { headers: { "user-agent": "gita-study-importer/1.0" } })).arrayBuffer())
    : readFileSync(arg);
  const got = createHash("sha256").update(buf).digest("hex");
  if (got !== PINNED) throw new Error(`checksum mismatch (got ${got}); review the source before re-pinning`);
  return buf;
}

export type Passage = { speaker: string | null; speakerNote?: string; lines: string[] };
export type ArnoldChapter = { chapter: number; title: string; colophon: string[]; passages: Passage[]; footnotes: Record<string, string> };

async function main() {
  let text = (await load(process.argv[2])).toString("utf8").replace(/\r/g, "");
  for (const c of CORRECTIONS) {
    if (text.split(c.find).length !== 2) throw new Error(`correction target not unique: ${c.find}`);
    text = text.replace(c.find, c.replace);
  }
  const lines = text.split("\n");
  const end = lines.findIndex((l) => l.startsWith("*** END OF THE PROJECT GUTENBERG"));

  // Global footnotes: "[FN#n]  text" possibly wrapped onto following lines.
  const fnStart = lines.findIndex((l) => l.startsWith("[FN#1]"));
  const footnotes: Record<string, string> = {};
  let cur: string | null = null;
  for (const l of lines.slice(fnStart, end)) {
    const m = l.match(/^\[FN#(\d+)\]\s*(.*)$/);
    if (m) { cur = m[1]; footnotes[cur] = m[2].trim(); }
    else if (cur && l.trim()) footnotes[cur] += " " + l.trim();
    else cur = null;
  }

  const titles: Record<number, string> = {};
  for (const l of lines) {
    const m = l.match(/^\s*([IVX]+)\. ([A-Z][A-Z ,-]+)$/);
    if (m && ROMAN.includes(m[1]) && !titles[ROMAN.indexOf(m[1]) + 1]) titles[ROMAN.indexOf(m[1]) + 1] = m[2].trim();
  }

  const chapters: ArnoldChapter[] = [];
  for (let c = 1; c <= 18; c++) {
    const start = lines.findIndex((l, i) => i < fnStart && l.trim() === `CHAPTER ${ROMAN[c - 1]}`);
    const stop = lines.findIndex((l, i) => i > start && /^\s*HERE END/.test(l));
    if (start < 0 || stop < 0) throw new Error(`chapter ${c} boundaries not found`);
    const colophon: string[] = [];
    for (let i = stop; i < lines.length && lines[i].trim(); i++) colophon.push(lines[i].trim());

    const passages: Passage[] = [];
    let speaker: string | null = null;
    let speakerNote: string | undefined;
    let para: string[] = [];
    const flush = () => {
      if (para.length) passages.push(speakerNote ? { speaker, speakerNote, lines: para } : { speaker, lines: para });
      para = []; speakerNote = undefined;
    };
    for (const raw of lines.slice(start + 1, stop)) {
      const l = raw.trim();
      if (!l) { flush(); continue; }
      const sm = l.match(SPEAKER);
      if (sm) { flush(); speaker = sm[1]; speakerNote = sm[2]?.slice(4, -1); continue; }
      para.push(raw.replace(/^ {2}/, "").trimEnd());
    }
    flush();
    const used: Record<string, string> = {};
    for (const p of passages) for (const l of [...p.lines, p.speakerNote ? `[FN#${p.speakerNote}]` : ""]) for (const m of l.matchAll(/\[FN#(\d+)\]/g)) used[m[1]] = footnotes[m[1]];
    if (passages.length === 0) throw new Error(`chapter ${c}: empty`);
    chapters.push({ chapter: c, title: titles[c] ?? "", colophon, passages, footnotes: used });
  }

  const out = {
    edition: {
      id: "arnold-1885",
      title: "The Song Celestial",
      author: "Sir Edwin Arnold (1832–1904)",
      year: 1885,
      lang: "en",
      licenseStatus: "public_domain",
      license: "Public domain worldwide (author died 1904).",
      alignment: "chapter",
      note: "A 19th-century English blank-verse poetic rendering. It is not verse-by-verse and sometimes paraphrases or omits lines (the translator notes this in his footnotes). Use it for reading a chapter as a whole, not to quote a specific shloka.",
      corrections: CORRECTIONS.map(({ find, replace, why }) => ({ find, replace, why })),
      source: { name: "Project Gutenberg eBook #2388", url: "https://www.gutenberg.org/ebooks/2388", sha256: PINNED },
    },
    chapters,
  };
  if (chapters.some((c, i) => c.chapter !== i + 1 || !CHAPTER_META[i])) throw new Error("chapter sequence");
  writeFileSync("content/translations/arnold-1885.json", JSON.stringify(out, null, 1) + "\n");
  console.log(chapters.map((c) => `${c.chapter}:${c.passages.length}p/${c.passages.reduce((n, p) => n + p.lines.length, 0)}l`).join(" "));
}
main().catch((e) => { console.error(e); process.exit(1); });
