"use client";
import { useState } from "react";
import { maskLine } from "@/lib/learn/study";

const LEVELS = [
  { en: "Full text", mr: "पूर्ण" },
  { en: "Every 2nd word hidden", mr: "अर्धे शब्द लपवा" },
  { en: "First letters only", mr: "फक्त पहिले अक्षर" },
  { en: "All hidden", mr: "सर्व लपवा" },
] as const;

/** Step-by-step memorisation of the verified Sanskrit: progressively hide words, tap a line to peek. */
export function MemorisePanel({ sanskrit, iast }: { sanskrit: string[]; iast: string[] }) {
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(1);
  const [script, setScript] = useState<"deva" | "iast">("deva");
  const [peek, setPeek] = useState<number | null>(null);
  const lines = script === "deva" ? sanskrit : iast;
  return (
    <details className="rounded-xl border border-sand bg-white/70 p-4 [&_summary]:cursor-pointer">
      <summary className="font-serif text-lg text-navy">Memorise this verse <span lang="mr" className="text-base text-muted">· पाठांतर</span></summary>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="How much to hide">
        {LEVELS.map((l, i) => (
          <button key={l.en} type="button" aria-pressed={level === i} onClick={() => { setLevel(i as 0 | 1 | 2 | 3); setPeek(null); }}
            className={`rounded-full border px-3 py-1 text-sm ${level === i ? "border-navy bg-navy text-cream" : "border-sand text-navy hover:bg-parchment"}`}>
            {l.en} <span lang="mr" className={level === i ? "" : "text-muted"}>· {l.mr}</span>
          </button>
        ))}
        <button type="button" onClick={() => setScript(script === "deva" ? "iast" : "deva")} className="rounded-full border border-sand px-3 py-1 text-sm text-navy hover:bg-parchment">
          {script === "deva" ? "Show in IAST" : "देवनागरी दाखवा"}
        </button>
      </div>
      <ol className="mt-4 space-y-2 text-center">
        {lines.map((line, i) => (
          <li key={i}>
            <button type="button" onClick={() => setPeek(peek === i ? null : i)} aria-label={`Line ${i + 1}: ${peek === i ? "hide" : "reveal"}`}
              lang={script === "deva" ? "sa" : "sa-Latn"}
              className={`w-full rounded-md px-2 py-1 hover:bg-parchment ${script === "deva" ? "font-deva text-xl" : "font-serif text-lg italic"} text-navy`}>
              {peek === i ? line : maskLine(line, level)}
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">Recite the verse, tapping a line to check it. When you can say it at this level, move to the next. Listening along with the chanting (where available) helps most.</p>
    </details>
  );
}
