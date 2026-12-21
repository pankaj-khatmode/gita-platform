/**
 * Reproducible import of the base Sanskrit text.
 *
 *   npx tsx scripts/import-gita.ts <dir-containing-verse.json-and-chapters.json>
 *   npx tsx scripts/import-gita.ts --download      (fetches the pinned files)
 *
 * Source: https://github.com/gita/gita (Unlicense / public domain dedication).
 * Only the Devanagari text and chapter Sanskrit names are taken from the source.
 * Transliteration is generated here; third-party translations / word meanings
 * in the source are deliberately NOT imported (see docs/CONTENT_POLICY.md).
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Sanscript from "@indic-transliteration/sanscript";
import { CHAPTER_META } from "../src/lib/content/chapter-meta";

const RAW_BASE = "https://raw.githubusercontent.com/gita/gita/main/data";
const PINNED = {
  "verse.json": "bb599e666e552bd65080f1f8da6d488f067237f64091ab265978861cf3fadec7",
  "chapters.json": "d435d980cef34fcb5529b2fa4c3e3ff617df44080094d22481b884299cc14dc9",
} as const;

type SrcVerse = { chapter_number: number; verse_number: number; text: string };
type SrcChapter = { chapter_number: number; name: string; verses_count: number };

const SPEAKERS: Record<string, { sa: string; en: string; mr: string }> = {
  "धृतराष्ट्र उवाच": { sa: "धृतराष्ट्र उवाच", en: "Dhṛtarāṣṭra", mr: "धृतराष्ट्र" },
  "सञ्जय उवाच": { sa: "सञ्जय उवाच", en: "Sañjaya", mr: "संजय" },
  "संजय उवाच": { sa: "सञ्जय उवाच", en: "Sañjaya", mr: "संजय" }, // orthographic variant
  "अर्जुन उवाच": { sa: "अर्जुन उवाच", en: "Arjuna", mr: "अर्जुन" },
  "श्री भगवानुवाच": { sa: "श्रीभगवानुवाच", en: "Śrī Bhagavān (Kṛṣṇa)", mr: "श्रीभगवान (श्रीकृष्ण)" },
};

const sha256 = (buf: Buffer | string) => createHash("sha256").update(buf).digest("hex");
// sanscript writes candrabindu (ँ) as "~"; standard IAST is m̐.
const iast = (s: string) => Sanscript.t(s, "devanagari", "iast").replace(/~/g, "m̐");

async function loadSource(arg: string | undefined): Promise<Record<keyof typeof PINNED, Buffer>> {
  const out = {} as Record<keyof typeof PINNED, Buffer>;
  for (const name of Object.keys(PINNED) as (keyof typeof PINNED)[]) {
    let buf: Buffer;
    if (arg === "--download" || !arg) {
      const res = await fetch(`${RAW_BASE}/${name}`);
      if (!res.ok) throw new Error(`download ${name}: HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
    } else {
      buf = readFileSync(join(arg, name));
    }
    const got = sha256(buf);
    if (got !== PINNED[name]) {
      throw new Error(`${name}: checksum mismatch (got ${got}). Source changed — review before re-pinning.`);
    }
    out[name] = buf;
  }
  return out;
}

/**
 * Documented orthographic normalizations of the source encoding (recorded in sources.json):
 *  - "ृ" + nukta → "ॄ" (vocalic long ṝ, e.g. पितॄन् in 1.26, 9.25, 10.29)
 *  - a nukta directly after a vowel sign is invalid and is removed (4.31 कुतोऽन्यः)
 */
export function normalizeDevanagari(s: string) {
  return s.normalize("NFC").replace(/\u0943\u093C/g, "\u0944").replace(/([\u093E-\u094C])\u093C/g, "$1");
}

/**
 * Spelling corrections of typing errors in the source, each verified against standard editions (Gita Press).
 * Applied before parsing; every correction must match exactly once or the import fails. Recorded in sources.json.
 * Keys use the SOURCE numbering.
 */
export const VERSE_CORRECTIONS: Record<string, { find: string; replace: string; why: string }[]> = {
  "1.34": [{ find: "श्चशुराः", replace: "श्वशुराः", why: "śvaśurāḥ (fathers-in-law): व typed as च" }],
  "5.8": [{ find: "श्रृणवन्", replace: "शृण्वन्", why: "śṛṇvan (hearing): misspelt" }],
  "9.21": [{ find: "एव त्रयी", replace: "एवं त्रयी", why: "evaṃ (thus): anusvara missing" }],
  "11.54": [{ find: "दृष्टुं", replace: "द्रष्टुं", why: "draṣṭuṃ (to see): दृ typed for द्र" }],
  "16.20": [{ find: "असुरीं योनि", replace: "आसुरीं योनि", why: "āsurīṃ (demonic): long ā missing" }],
  "17.23": [{ find: "तत्सदिति", replace: "ॐ तत्सदिति", why: "oṃ tat sat: ॐ lost from the source (the line is a syllable short without it)" }],
  "17.25": [{ find: "क्रियन्ते मोक्षकाङ्क्षि", replace: "क्रियन्ते मोक्षकाङ्क्षिभिः", why: "mokṣakāṅkṣibhiḥ (by seekers of liberation): ending cut off" }],
};
/** श्रृ (śrṛ) is a common mistyping of शृ (śṛ, from √śru 'hear'); it occurs in 15 verses of the source. */
export const GLOBAL_CORRECTIONS: { find: string | RegExp; replace: string; label?: string; why: string }[] = [
  { find: "श्रृ", replace: "शृ", why: "śṛṇu / śṛṇoti etc. (hear): श्रृ typed for शृ" },
  // In 26 verses the ि sign follows the virama instead of the conjunct, e.g. कश्िचत् for कश्चित्, भक्ितर् for भक्तिर्.
  {
    find: /\u094d\u093f((?:[\u0915-\u0939]\u094d)*[\u0915-\u0939])/g,
    replace: "\u094d$1\u093f",
    label: "्ि + conjunct → conjunct + ि (26 verses)",
    why: "kaścit, niścita, bhakti, aśvinau, tattrividham etc.: vowel sign ि typed before the conjunct's last consonant",
  },
];

export function correctSource(ref: string, text: string): string {
  let t = text.normalize("NFC");
  for (const c of VERSE_CORRECTIONS[ref] ?? []) {
    if (t.split(c.find).length !== 2) throw new Error(`Correction for ${ref} did not match exactly once: ${c.find}`);
    t = t.replace(c.find, c.replace);
  }
  for (const c of GLOBAL_CORRECTIONS) t = typeof c.find === "string" ? t.split(c.find).join(c.replace) : t.replace(c.find, c.replace);
  return t;
}

/** Split normalized Devanagari into speaker + half-verse lines, ending with "॥". */
export function parseVerseText(raw: string) {
  let t = normalizeDevanagari(raw).replace(/\s+/g, " ").trim();
  // strip trailing verse marker "।।2.47।।" (one source entry has a single closing danda)
  t = t.replace(/\s*।।\s*\d+\.\d+\s*।{1,2}\s*$/, "").trim();
  let speaker: (typeof SPEAKERS)[string] | null = null;
  const m = t.match(/^([^।]*?(?:उवाच|भगवानुवाच))\s*/);
  if (m) {
    const key = m[1].trim();
    speaker = SPEAKERS[key];
    if (!speaker) throw new Error(`Unknown speaker tag: ${key}`);
    t = t.slice(m[0].length).trim();
  }
  const parts = t.split("।").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) throw new Error(`Unexpected verse structure: ${raw}`);
  const lines = parts.map((p, i) => (i === parts.length - 1 ? `${p}॥` : `${p}।`));
  return { speaker, lines };
}

async function main() {
  const src = await loadSource(process.argv[2]);
  const verses: SrcVerse[] = JSON.parse(src["verse.json"].toString("utf8"));
  const chapters: SrcChapter[] = JSON.parse(src["chapters.json"].toString("utf8"));
  if (chapters.length !== 18) throw new Error("expected 18 chapters in source");

  const outDir = join(process.cwd(), "content", "chapters");
  mkdirSync(outDir, { recursive: true });
  let total = 0;
  let currentSpeaker: (typeof SPEAKERS)[string] | null = null;

  for (const ch of chapters.sort((a, b) => a.chapter_number - b.chapter_number)) {
    const meta = CHAPTER_META[ch.chapter_number - 1];
    const srcVerses = verses
      .filter((v) => v.chapter_number === ch.chapter_number)
      .sort((a, b) => a.verse_number - b.verse_number);

    const out = [];
    let supplementary = null;
    for (const v of srcVerses) {
      const { speaker, lines } = parseVerseText(correctSource(`${v.chapter_number}.${v.verse_number}`, v.text));
      if (speaker) currentSpeaker = speaker;
      if (!currentSpeaker) throw new Error(`No speaker for ${v.chapter_number}.${v.verse_number}`);
      let num = v.verse_number;
      // 700-verse vulgate: Arjuna's question opening ch.13 is not counted.
      if (ch.chapter_number === 13) {
        if (v.verse_number === 1) {
          supplementary = {
            chapter: 13, verse: 0, ref: "13.0", supplementary: true,
            note: "Found in some recensions; not counted in the 700-verse Śaṅkara / Gita Press numbering.",
            speaker: currentSpeaker, speakerTag: speaker ? speaker.sa : null,
            sanskrit: lines, iast: lines.map(iast),
            source: { dataset: "gita/gita", sourceRef: "13.1" },
          };
          continue;
        }
        num = v.verse_number - 1;
      }
      out.push({
        chapter: ch.chapter_number, verse: num, ref: `${ch.chapter_number}.${num}`,
        speaker: currentSpeaker, speakerTag: speaker ? speaker.sa : null,
        sanskrit: lines, iast: lines.map(iast),
        source: { dataset: "gita/gita", sourceRef: `${v.chapter_number}.${v.verse_number}` },
      });
    }
    out.forEach((v, i) => { if (v.verse !== i + 1) throw new Error(`gap at ${v.ref}`); });
    if (out.length !== meta.verseCount) {
      throw new Error(`Chapter ${ch.chapter_number}: ${out.length} verses, expected ${meta.verseCount}`);
    }
    total += out.length;
    const file = {
      chapter: ch.chapter_number,
      nameSanskrit: ch.name,
      nameIast: iast(ch.name),
      verseCount: out.length,
      supplementary,
      verses: out,
    };
    writeFileSync(join(outDir, `${String(ch.chapter_number).padStart(2, "0")}.json`), JSON.stringify(file, null, 1) + "\n");
  }
  if (total !== 700) throw new Error(`Total ${total}, expected 700`);

  writeFileSync(
    join(process.cwd(), "content", "sources.json"),
    JSON.stringify({
      baseText: {
        name: "The Bhagavad Gita in JSON (gita/gita)",
        url: "https://github.com/gita/gita",
        license: "Unlicense (public-domain dedication); the Sanskrit text itself is ancient and public domain",
        files: Object.fromEntries(Object.entries(PINNED).map(([k, v]) => [`${RAW_BASE}/${k}`, { sha256: v }])),
        normalizations: ["ृ + nukta → ॄ (1.26, 9.25, 10.29)", "stray nukta after vowel sign removed (4.31)"],
        corrections: [
          ...Object.entries(VERSE_CORRECTIONS).flatMap(([ref, cs]) => cs.map((c) => `${ref}: ${c.find} → ${c.replace} (${c.why})`)),
          ...GLOBAL_CORRECTIONS.map((c) => `all verses: ${c.label ?? `${c.find} → ${c.replace}`} (${c.why})`),
        ],
        numbering: "700-verse vulgate (Śaṅkara / Gita Press). Source 13.1 stored as supplementary 13.0; source 13.n → 13.(n-1).",
        imported: new Date().toISOString().slice(0, 10),
        notImported: "Source translations, commentaries and word meanings belong to their respective authors/publishers and are not imported.",
      },
      transliteration: { scheme: "IAST", tool: "@indic-transliteration/sanscript", generated: true },
    }, null, 2) + "\n",
  );
  console.log(`Imported 18 chapters, ${total} verses (+1 supplementary).`);
}

if (process.argv[1]?.endsWith("import-gita.ts")) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
