/**
 * Lists every AI narration to generate (one JSON line per clip), using exactly the text shown on the site.
 *   npx tsx scripts/export-narration.ts > jobs.jsonl
 * Sanskrit is never included: Sanskrit audio must be a human recording.
 */
import { narrationText } from "../src/lib/audio/narration";
import { KIND_LANG, NARRATION_KINDS } from "../src/lib/audio/types";
import { ALL_VERSES } from "../src/lib/content/data";

for (const v of ALL_VERSES) {
  for (const kind of NARRATION_KINDS) {
    const text = narrationText(v.ref, kind);
    if (text) process.stdout.write(JSON.stringify({ id: `${v.ref}-${kind}`, ref: v.ref, kind, lang: KIND_LANG[kind], text }) + "\n");
  }
}
