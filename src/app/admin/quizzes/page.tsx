import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getStaffContext } from "@/lib/supabase/session";
import { addQuestion, createQuiz, deleteQuestion, setQuizPublished } from "../actions";
import { Submit } from "../_client";
import { AdminLoading, Flash, PageTitle, btnDanger, btnGhost, gate, input } from "../_ui";

export const metadata: Metadata = { title: "Quizzes", robots: { index: false } };

type Quiz = { id: number; title: string; level: string; chapter: number | null; is_published: boolean };
type Q = { id: number; prompt: { en: string; mr?: string }; options: string[]; answer_index: number; explanation: string | null; verses: { ref: string } | null };

async function Quizzes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await getStaffContext();
  const blocked = gate(ctx, ["admin"]);
  if (blocked || ctx.state !== "staff") return blocked;
  const sp = await searchParams;
  const id = Number(sp.id);
  const { data } = await ctx.db.from("quizzes").select("id, title, level, chapter, is_published").order("id");
  const quizzes = (data ?? []) as Quiz[];
  const quiz = quizzes.find((q) => q.id === id);
  let questions: Q[] = [];
  if (quiz) {
    const { data: qs } = await ctx.db.from("quiz_questions").select("id, prompt, options, answer_index, explanation, verses(ref)").eq("quiz_id", quiz.id).order("id");
    questions = (qs ?? []) as unknown as Q[];
  }
  return (
    <>
      <Flash searchParams={searchParams} />
      <div className="grid gap-6 md:grid-cols-[16rem_1fr]">
        <aside>
          <ul className="space-y-1 text-sm">
            {quizzes.map((q) => (
              <li key={q.id}><Link href={`/admin/quizzes?id=${q.id}`} className={`block rounded-md px-3 py-2 ${q.id === id ? "bg-parchment" : "hover:bg-parchment/60"}`}>
                {q.title}<span className="block text-xs text-muted">{q.level}{q.chapter ? ` · ch ${q.chapter}` : ""} · {q.is_published ? "published" : "draft"}</span>
              </Link></li>
            ))}
          </ul>
          <form action={createQuiz} className="mt-4 space-y-2 rounded-xl border border-sand bg-white/80 p-4">
            <h2 className="font-semibold text-navy">New quiz</h2>
            <label className="block text-sm">Title<input name="title" required className={input} /></label>
            <label className="block text-sm">Level<select name="level" className={input}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
            <label className="block text-sm">Chapter (optional)<input name="chapter" type="number" min={1} max={18} className={input} /></label>
            <Submit>Create</Submit>
          </form>
        </aside>
        <section>
          {!quiz ? <p className="text-muted">Choose or create a quiz. Built-in quizzes on the Learn page are generated automatically from the verified text; use this for hand-written questions.</p> : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-serif text-2xl text-navy">{quiz.title}</h2>
                <form action={setQuizPublished}>
                  <input type="hidden" name="id" value={quiz.id} /><input type="hidden" name="publish" value={quiz.is_published ? "0" : "1"} />
                  <Submit className={btnGhost}>{quiz.is_published ? "Unpublish" : "Publish"}</Submit>
                </form>
                {quiz.is_published && <Link className="text-sm text-navy underline" href={`/learn?quiz=${quiz.id}`}>Open on Learn page</Link>}
              </div>
              <ol className="mt-4 space-y-3">
                {questions.map((q, n) => (
                  <li key={q.id} className="rounded-lg border border-sand bg-white/80 p-3 text-sm">
                    <p className="font-medium">{n + 1}. {q.prompt.en}</p>
                    {q.prompt.mr && <p lang="mr" className="text-muted">{q.prompt.mr}</p>}
                    <ul className="mt-1 list-disc pl-5">{q.options.map((o, k) => <li key={k} className={k === q.answer_index ? "font-semibold text-emerald-800" : ""}>{o}</li>)}</ul>
                    {q.explanation && <p className="mt-1 text-muted">{q.explanation}</p>}
                    {q.verses && <p className="text-xs">Verse: <Link className="underline" href={`/chapters/${q.verses.ref.replace(".", "/")}`}>{q.verses.ref}</Link></p>}
                    <form action={deleteQuestion} className="mt-2"><input type="hidden" name="id" value={q.id} /><input type="hidden" name="quiz_id" value={quiz.id} /><Submit className={btnDanger}>Delete</Submit></form>
                  </li>
                ))}
              </ol>
              <form action={addQuestion} className="mt-6 grid gap-3 rounded-xl border border-sand bg-white/80 p-5 sm:grid-cols-2">
                <input type="hidden" name="quiz_id" value={quiz.id} />
                <h3 className="font-semibold text-navy sm:col-span-2">Add a question</h3>
                <label className="text-sm sm:col-span-2">Question (English)<input name="prompt_en" required className={input} /></label>
                <label className="text-sm sm:col-span-2">Question (Marathi, optional)<input name="prompt_mr" lang="mr" className={input} /></label>
                {[0, 1, 2, 3].map((i) => <label key={i} className="text-sm">Option {i + 1}<input name={`option_${i}`} required={i < 2} className={input} /></label>)}
                <label className="text-sm">Correct option<select name="answer_index" className={input}>{[0, 1, 2, 3].map((i) => <option key={i} value={i}>Option {i + 1}</option>)}</select></label>
                <label className="text-sm">Related verse (optional)<input name="ref" placeholder="2.47" className={input} /></label>
                <label className="text-sm sm:col-span-2">Explanation<textarea name="explanation" rows={2} className={input} /></label>
                <div><Submit>Add question</Submit></div>
              </form>
            </>
          )}
        </section>
      </div>
    </>
  );
}

export default function QuizzesAdminPage(props: PageProps<"/admin/quizzes">) {
  return (
    <div>
      <PageTitle>Quizzes</PageTitle>
      <Suspense fallback={<AdminLoading />}><Quizzes searchParams={props.searchParams} /></Suspense>
    </div>
  );
}
