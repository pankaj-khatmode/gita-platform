"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { chapterProgress, computeStreak, useUserData, userActions, type UserData } from "@/lib/user-store";

const href = (ref: string) => `/chapters/${ref.replace(".", "/")}`;
const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function DashboardClient({ verseCounts, chapterNames, authEnabled }: { verseCounts: number[]; chapterNames: string[]; authEnabled: boolean }) {
  const d = useUserData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const reads = d.activity.filter((a) => a.kind === "read");
  const listens = d.activity.filter((a) => a.kind === "listen");
  const last = reads[0];
  const progress = chapterProgress(d.activity, verseCounts);
  const uniqueRead = new Set(reads.map((a) => a.ref)).size;
  const streak = d.activity.length ? computeStreak(d.activity) : 0; // no clock read during prerender (empty data)
  const favourites = d.bookmarks.filter((b) => b.favourite);
  const notes = Object.entries(d.notes).sort((a, b) => b[1].at - a[1].at);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gita-journey-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importData = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as UserData;
      if (data.version !== 1 || !Array.isArray(data.bookmarks)) throw new Error();
      userActions.importData(data);
      setMsg("Imported.");
    } catch { setMsg("That file is not a valid export."); }
  };

  const card = "rounded-xl border border-sand bg-white/80 p-5";
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        {[["Verses read", uniqueRead, "/700"], ["Day streak", streak, streak === 1 ? " day" : " days"], ["Chapters completed", progress.filter((p) => p.complete).length, "/18"], ["Listening sessions", listens.length, ""]].map(([l, v, s]) => (
          <div key={l as string} className={card}><p className="text-sm text-muted">{l}</p><p className="font-serif text-3xl text-navy">{v}<span className="text-base text-muted">{s}</span></p></div>
        ))}
      </div>

      <section className={card}>
        <h2 className="font-serif text-xl text-navy">Continue where you left off <span lang="mr" className="text-base text-muted">· पुढे वाचा</span></h2>
        {last ? <p className="mt-2">Last read: <Link className="font-semibold text-saffron underline" href={href(last.ref)}>Shloka {last.ref}</Link> on {when(last.at)}</p>
          : <p className="mt-2 text-muted">You haven’t read any verses yet. <Link className="underline" href="/chapters/1/1">Start with 1.1</Link>.</p>}
      </section>

      <section className={card}>
        <h2 className="font-serif text-xl text-navy">Reading progress</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {progress.map((p) => (
            <li key={p.chapter}>
              <Link href={`/chapters/${p.chapter}`} className="block text-sm">
                <span className="flex justify-between"><span>{p.chapter}. {chapterNames[p.chapter - 1]}</span><span className="text-muted">{p.read}/{p.total}</span></span>
                <span className="mt-1 block h-1.5 rounded bg-sand"><span className="block h-1.5 rounded bg-saffron" style={{ width: `${(p.read / p.total) * 100}%` }} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-serif text-xl text-navy">Favourites ♥</h2>
          {favourites.length ? <ul className="mt-2 flex flex-wrap gap-2">{favourites.map((b) => <li key={b.ref}><Link className="rounded-full border border-lotus/40 px-3 py-1 text-sm" href={href(b.ref)}>{b.ref}</Link></li>)}</ul> : <p className="mt-2 text-sm text-muted">None yet.</p>}
          <h2 className="mt-5 font-serif text-xl text-navy">Bookmarks</h2>
          {d.bookmarks.length ? <ul className="mt-2 flex flex-wrap gap-2">{d.bookmarks.map((b) => <li key={b.ref}><Link className="rounded-full border border-sand px-3 py-1 text-sm" href={href(b.ref)}>{b.ref}</Link></li>)}</ul> : <p className="mt-2 text-sm text-muted">None yet.</p>}
        </section>
        <section className={card}>
          <h2 className="font-serif text-xl text-navy">My notes</h2>
          {notes.length ? <ul className="mt-2 space-y-2">{notes.map(([ref, n]) => <li key={ref} className="text-sm"><Link className="font-semibold text-saffron" href={href(ref)}>{ref}</Link> — <span className="whitespace-pre-wrap">{n.body.slice(0, 160)}{n.body.length > 160 && "…"}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted">No notes yet. Add one from any verse page.</p>}
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className={card}>
          <h2 className="font-serif text-xl text-navy">Saved AI answers</h2>
          {d.savedAnswers.length ? <ul className="mt-2 space-y-3">{d.savedAnswers.map((a) => (
            <li key={a.id} className="text-sm"><p className="font-medium">{a.question}</p><p className="text-muted">Verses: {a.refs.map((r) => <Link key={r} className="mr-1 underline" href={href(r)}>{r}</Link>)}</p>
              <button type="button" className="text-xs text-red-800 underline" onClick={() => userActions.removeAnswer(a.id)}>Remove</button></li>))}</ul>
            : <p className="mt-2 text-sm text-muted">Answers you save from “Ask” appear here.</p>}
        </section>
        <section className={card}>
          <h2 className="font-serif text-xl text-navy">History</h2>
          <ul className="mt-2 max-h-56 space-y-1 overflow-auto text-sm">
            {d.activity.slice(0, 50).map((a, i) => <li key={i}><span className="text-muted">{when(a.at)}</span> · {a.kind === "read" ? "Read" : "Listened to"} <Link className="underline" href={href(a.ref)}>{a.ref}</Link></li>)}
            {!d.activity.length && <li className="text-muted">Nothing yet.</li>}
          </ul>
          {d.quizResults.length > 0 && <p className="mt-3 text-sm">Last quiz: {d.quizResults[0].score}/{d.quizResults[0].total} ({d.quizResults[0].key})</p>}
        </section>
      </div>

      <section className={card}>
        <h2 className="font-serif text-xl text-navy">Your data</h2>
        <p className="mt-1 text-sm text-muted">
          {authEnabled ? <>Sign in to keep your journey in sync across devices. <Link className="underline" href="/login">Sign in</Link>.</>
            : "Your journey is stored privately in this browser. Cloud sync across devices becomes available once accounts are enabled on this site. Meanwhile you can export and import it."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={exportData} className="rounded-md border border-sand px-3 py-1.5 text-sm">Export</button>
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-md border border-sand px-3 py-1.5 text-sm">Import</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          <button type="button" onClick={() => { if (confirm("Delete all your bookmarks, notes and history from this browser?")) userActions.clearAll(); }} className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-800">Clear all</button>
          {msg && <span role="status" className="self-center text-sm">{msg}</span>}
        </div>
      </section>
    </div>
  );
}
