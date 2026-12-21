/** Checks content/drafts: every verse present, scripts correct, every glossed word found in that verse's IAST. */
import { CHAPTERS, CURATED_REFS } from "../src/lib/content/data";
import { parseWordMeaningsFor, scriptIssue } from "../src/lib/admin/validation-core";
import { readFileSync } from "node:fs";

let problems = 0;
const only = process.argv[2] ? Number(process.argv[2]) : undefined;
for (const c of CHAPTERS) {
  if (only && c.chapter !== only) continue;
  const d = JSON.parse(readFileSync(`content/drafts/${String(c.chapter).padStart(2, "0")}.json`, "utf8"));
  const have = Object.keys(d.verses).length;
  if (!have) { console.log(`ch ${c.chapter}: empty`); continue; }
  for (const v of c.verses) {
    const e = d.verses[String(v.verse)];
    if (!e && CURATED_REFS.includes(v.ref)) continue; // has editorial study notes
    if (!e) { console.log(`${v.ref}: missing`); problems++; continue; }
    for (const [lang, t] of [["en", e.en], ["mr", e.mr]] as const) {
      const i = !t ? "empty" : scriptIssue(t, lang);
      if (i) { console.log(`${v.ref} ${lang}: ${i}`); problems++; }
    }
    if (!e.w?.length) { console.log(`${v.ref}: no word meanings`); problems++; continue; }
    const text = e.w.map((w: string[]) => w.join(" | ")).join("\n");
    const r = parseWordMeaningsFor(text, v.iast);
    for (const m of [...r.errors, ...r.warnings]) { console.log(`${v.ref}: ${m}`); problems++; }
  }
  const extra = Object.keys(d.verses).filter((k) => !c.verses.some((v) => String(v.verse) === k));
  if (extra.length) { console.log(`ch ${c.chapter}: unknown verse keys ${extra}`); problems++; }
  const need = c.verses.filter((v) => !CURATED_REFS.includes(v.ref)).length;
  console.log(`ch ${c.chapter}: ${have}/${need}`);
}
console.log(problems ? `${problems} problem(s)` : "OK");
process.exit(problems ? 1 : 0);
