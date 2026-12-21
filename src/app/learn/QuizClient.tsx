"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { Level, Question } from "@/lib/quiz";
import { Badge } from "@/components/ui/Badge";
import { userActions } from "@/lib/user-store";

const LEVELS: { id: Level; en: string; mr: string; d: string }[] = [
  { id: "beginner", en: "Beginner", mr: "प्राथमिक", d: "Chapter names, verse counts, famous verses" },
  { id: "intermediate", en: "Intermediate", mr: "मध्यम", d: "Identify chapters and speakers, word meanings" },
  { id: "advanced", en: "Advanced", mr: "प्रगत", d: "Fill in the Sanskrit, word meanings, speakers" },
];

export function QuizClient() {
  const params = useSearchParams();
  const chapterParam = Number(params.get("chapter"));
  const chapter = chapterParam >= 1 && chapterParam <= 18 ? chapterParam : undefined;
  const quizId = Number(params.get("quiz")) > 0 ? Number(params.get("quiz")) : undefined;
  const [chosenLevel, setLevel] = useState<Level | null>(null);
  const level: Level | null = chosenLevel ?? (chapter || quizId ? "intermediate" : null);
  const [title, setTitle] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [seed, setSeed] = useState(1);
  const [qs, setQs] = useState<Question[] | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [review, setReview] = useState(false);
  const [mistakes, setMistakes] = useState<Question[]>([]);

  useEffect(() => {
    if (!level) return;
    let cancelled = false;
    const url = quizId ? `/api/quiz?quiz=${quizId}` : `/api/quiz?level=${level}&seed=${seed}${chapter ? `&chapter=${chapter}` : ""}`;
    fetch(url).then((r) => r.json()).then((d) => {
      if (cancelled) return;
      if (!d.questions) { setLoadError(d.error ?? "Could not load the quiz."); return; }
      setTitle(d.title ?? null); setQs(d.questions); setI(0); setPicked(null); setScore(0); setMistakes([]); setReview(false);
    });
    return () => { cancelled = true; };
  }, [level, seed, chapter, quizId]);

  if (!level) {
    return (
      <ul className="grid gap-4 sm:grid-cols-3">
        {LEVELS.map((l) => (
          <li key={l.id}>
            <button type="button" onClick={() => { setLevel(l.id); setSeed(Math.floor(Math.random() * 1e9)); }} className="h-full w-full rounded-xl border border-sand bg-white/70 p-5 text-left hover:border-gold">
              <p className="font-serif text-xl text-navy">{l.en} <span lang="mr" className="text-base text-muted">· {l.mr}</span></p>
              <p className="mt-1 text-sm text-muted">{l.d}</p>
            </button>
          </li>
        ))}
      </ul>
    );
  }
  if (loadError) return <p role="alert" className="text-muted">{loadError}</p>;
  if (!qs) return <p className="text-muted">Preparing questions…</p>;

  const done = i >= qs.length;
  if (done) {
    return (
      <div className="rounded-xl border border-sand bg-white/80 p-6">
        <p className="font-serif text-3xl text-navy">Score: {score} / {qs.length}</p>
        <p className="mt-1 text-muted">{score === qs.length ? "Excellent!" : "Review the ones you missed below."}</p>
        {mistakes.length > 0 && (
          <div className="mt-4">
            <button type="button" onClick={() => setReview((r) => !r)} className="text-sm text-navy underline">{review ? "Hide" : "Revision mode: review"} {mistakes.length} missed</button>
            {review && (
              <ul className="mt-3 space-y-3">
                {mistakes.map((m) => (
                  <li key={m.id} className="rounded-lg border border-sand p-3 text-sm">
                    <p className="font-medium">{m.promptEn}</p>
                    <p className="mt-1">Answer: <span className="font-semibold">{m.options[m.answer]}</span></p>
                    <p className="mt-1 text-muted">{m.explanationEn}</p>
                    {m.ref && <Link className="text-navy underline" href={`/chapters/${m.ref.replace(".", "/")}`}>Read {m.ref}</Link>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => setSeed(Math.floor(Math.random() * 1e9))} className="rounded-md bg-saffron px-4 py-2 text-white">{quizId ? "Try again" : "New quiz"}</button>
          {!chapter && !quizId && <button type="button" onClick={() => { setLevel(null); setQs(null); }} className="rounded-md border border-sand px-4 py-2 text-navy">Change level</button>}
        </div>
      </div>
    );
  }

  const q = qs[i];
  const answered = picked !== null;
  const choose = (k: number) => {
    if (answered) return;
    setPicked(k);
    const correct = k === q.answer;
    if (correct) setScore((s) => s + 1); else setMistakes((m) => [...m, q]);
    if (i === qs.length - 1) userActions.addQuizResult({ key: quizId ? `quiz${quizId}` : `${chapter ? `ch${chapter}` : level}`, score: score + (correct ? 1 : 0), total: qs.length });
  };

  return (
    <div className="rounded-xl border border-sand bg-white/80 p-6">
      <div className="flex items-center justify-between text-sm text-muted">
        <span>Question {i + 1} of {qs.length}{title ? ` · ${title}` : chapter ? ` · Chapter ${chapter}` : ` · ${level}`}</span>
        <span>Score {score}</span>
      </div>
      <progress className="mt-2 h-1 w-full accent-saffron" value={i} max={qs.length} aria-label="Progress" />
      <p className="mt-4 font-serif text-xl text-navy">{q.promptEn}</p>
      <p lang="mr" className="text-muted">{q.promptMr}</p>
      {q.draftContent && <p className="mt-1"><Badge tone="draft">Based on draft word meanings</Badge></p>}
      {q.display?.sanskrit && <p lang="sa" className="deva mt-4 text-lg text-navy">{q.display.sanskrit.map((l, k) => <span key={k} className="block">{l}</span>)}</p>}
      {q.display?.iast && <p className="iast mt-1 text-muted">{q.display.iast.map((l, k) => <span key={k} className="block">{l}</span>)}</p>}
      <ul className="mt-5 grid gap-2" role="list">
        {q.options.map((o, k) => {
          const state = !answered ? "" : k === q.answer ? "border-emerald-500 bg-emerald-50" : k === picked ? "border-red-400 bg-red-50" : "opacity-70";
          return (
            <li key={k}>
              <button type="button" onClick={() => choose(k)} disabled={answered} className={`w-full rounded-lg border border-sand px-4 py-3 text-left ${state} ${q.kind === "fill_blank" ? "iast" : ""}`}>
                {o}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div role="status" className="mt-4 rounded-lg bg-parchment/60 p-3 text-sm">
          <p className="font-semibold">{picked === q.answer ? "Correct ✓" : `Not quite — the answer is: ${q.options[q.answer]}`}</p>
          <p className="mt-1">{q.explanationEn}</p>
          <button type="button" onClick={() => { setI(i + 1); setPicked(null); }} className="mt-3 rounded-md bg-navy px-4 py-1.5 text-cream" autoFocus>
            {i === qs.length - 1 ? "See results" : "Next question"}
          </button>
        </div>
      )}
    </div>
  );
}
