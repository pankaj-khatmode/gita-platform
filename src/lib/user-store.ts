"use client";
/**
 * Personal data store. Guests: browser localStorage. When Supabase is configured and the
 * user signs in, src/lib/supabase/sync.ts mirrors these records to RLS-protected tables.
 */
import { useSyncExternalStore } from "react";

export type Bookmark = { ref: string; favourite: boolean; at: number };
export type Activity = { ref: string; kind: "read" | "listen"; at: number };
export type SavedAnswer = { id: string; question: string; refs: string[]; summary: string; at: number };
export type QuizResult = { key: string; score: number; total: number; at: number };
export type UserData = {
  version: 1;
  bookmarks: Bookmark[];
  notes: Record<string, { body: string; at: number }>;
  activity: Activity[];
  savedAnswers: SavedAnswer[];
  quizResults: QuizResult[];
  audioPositions: Record<string, number>;
};

const KEY = "gita.user.v1";
const EMPTY: UserData = { version: 1, bookmarks: [], notes: {}, activity: [], savedAnswers: [], quizResults: [], audioPositions: {} };
let state: UserData = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = { ...EMPTY, ...JSON.parse(raw) };
  } catch { /* corrupted storage: start fresh */ }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && e.newValue) { state = { ...EMPTY, ...JSON.parse(e.newValue) }; listeners.forEach((l) => l()); }
  });
}

function commit(next: UserData) {
  state = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* quota */ }
  listeners.forEach((l) => l());
}

export function getUserData(): UserData { load(); return state; }

export function useUserData(): UserData {
  return useSyncExternalStore(
    (cb) => { load(); listeners.add(cb); return () => listeners.delete(cb); },
    () => { load(); return state; },
    () => EMPTY,
  );
}

const now = () => Date.now();

export const userActions = {
  toggleBookmark(ref: string) {
    const s = getUserData();
    const exists = s.bookmarks.some((b) => b.ref === ref);
    commit({ ...s, bookmarks: exists ? s.bookmarks.filter((b) => b.ref !== ref) : [{ ref, favourite: false, at: now() }, ...s.bookmarks] });
  },
  toggleFavourite(ref: string) {
    const s = getUserData();
    const b = s.bookmarks.find((x) => x.ref === ref);
    const bookmarks = b
      ? s.bookmarks.map((x) => (x.ref === ref ? { ...x, favourite: !x.favourite } : x))
      : [{ ref, favourite: true, at: now() }, ...s.bookmarks];
    commit({ ...s, bookmarks });
  },
  setNote(ref: string, body: string) {
    const s = getUserData();
    const notes = { ...s.notes };
    if (body.trim()) notes[ref] = { body: body.slice(0, 10000), at: now() };
    else delete notes[ref];
    commit({ ...s, notes });
  },
  record(ref: string, kind: Activity["kind"]) {
    const s = getUserData();
    const last = s.activity[0];
    if (last && last.ref === ref && last.kind === kind && now() - last.at < 60_000) return;
    commit({ ...s, activity: [{ ref, kind, at: now() }, ...s.activity].slice(0, 2000) });
  },
  saveAnswer(a: Omit<SavedAnswer, "id" | "at">) {
    const s = getUserData();
    commit({ ...s, savedAnswers: [{ ...a, id: crypto.randomUUID(), at: now() }, ...s.savedAnswers].slice(0, 200) });
  },
  removeAnswer(id: string) {
    const s = getUserData();
    commit({ ...s, savedAnswers: s.savedAnswers.filter((a) => a.id !== id) });
  },
  addQuizResult(r: Omit<QuizResult, "at">) {
    const s = getUserData();
    commit({ ...s, quizResults: [{ ...r, at: now() }, ...s.quizResults].slice(0, 500) });
  },
  setAudioPosition(key: string, sec: number) {
    const s = getUserData();
    commit({ ...s, audioPositions: { ...s.audioPositions, [key]: Math.floor(sec) } });
  },
  importData(data: UserData) { commit({ ...EMPTY, ...data }); },
  clearAll() { commit(EMPTY); },
};

/** Pure helpers (also unit-tested). */
export function localDayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function computeStreak(activity: Activity[], today = Date.now()): number {
  const days = new Set(activity.map((a) => localDayKey(a.at)));
  let streak = 0;
  let cursor = today;
  if (!days.has(localDayKey(cursor))) cursor -= 86400000; // streak still alive if read yesterday
  while (days.has(localDayKey(cursor))) { streak++; cursor -= 86400000; }
  return streak;
}

export function chapterProgress(activity: Activity[], chapterVerseCounts: number[]) {
  const read = new Set(activity.filter((a) => a.kind === "read").map((a) => a.ref));
  return chapterVerseCounts.map((count, i) => {
    let n = 0;
    for (let v = 1; v <= count; v++) if (read.has(`${i + 1}.${v}`)) n++;
    return { chapter: i + 1, read: n, total: count, complete: n === count };
  });
}
