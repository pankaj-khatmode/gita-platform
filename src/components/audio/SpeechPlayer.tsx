"use client";
/**
 * Listen to a verse with the device's own speech engine (Web Speech API).
 * This is synthesized speech, not a recording, and is labelled as such. No audio files are created or stored.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { userActions } from "@/lib/user-store";

export type SpeechKind = "sanskrit" | "sanskrit_slow" | "marathi" | "english";
type Texts = { sanskrit: string[]; marathi?: string; english?: string };

const MODES: { kind: SpeechKind; en: string; mr: string; langs: string[]; rate: number }[] = [
  { kind: "sanskrit", en: "Sanskrit", mr: "संस्कृत", langs: ["sa-IN", "hi-IN", "mr-IN", "ne-NP"], rate: 0.85 },
  { kind: "sanskrit_slow", en: "Sanskrit (slow)", mr: "सावकाश", langs: ["sa-IN", "hi-IN", "mr-IN", "ne-NP"], rate: 0.55 },
  { kind: "marathi", en: "Marathi meaning", mr: "मराठी अर्थ", langs: ["mr-IN", "hi-IN"], rate: 0.95 },
  { kind: "english", en: "English meaning", mr: "इंग्रजी अर्थ", langs: ["en-IN", "en-GB", "en-US", "en"], rate: 0.95 },
];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

// Voices load asynchronously; expose them as an external store (stable snapshot between changes).
let voiceCache: SpeechSynthesisVoice[] = [];
const EMPTY: SpeechSynthesisVoice[] = [];
function subscribe(cb: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return () => {};
  const update = () => { voiceCache = window.speechSynthesis.getVoices(); cb(); };
  update();
  window.speechSynthesis.addEventListener("voiceschanged", update);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
}
const useVoices = () => useSyncExternalStore(subscribe, () => voiceCache, () => EMPTY);
const supported = () => typeof window !== "undefined" && "speechSynthesis" in window;
const useSupported = () => useSyncExternalStore(() => () => {}, supported, () => true);

export function pickVoice(voices: SpeechSynthesisVoice[], langs: string[]): SpeechSynthesisVoice | undefined {
  for (const l of langs) {
    const exact = voices.find((v) => v.lang.toLowerCase() === l.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(l.toLowerCase().split("-")[0] + "-"));
    if (prefix && l.split("-")[0] !== "en") return prefix;
  }
  return langs.includes("en") ? voices.find((v) => v.lang.toLowerCase().startsWith("en")) : undefined;
}

/** Text to speak: dandas become pauses, verse markers are dropped. */
export function speakable(kind: SpeechKind, t: Texts): string | undefined {
  if (kind === "marathi") return t.marathi;
  if (kind === "english") return t.english;
  return t.sanskrit.map((l) => l.replace(/॥[^॥]*॥/g, "").replace(/[।॥|\s]+$/, "").replace(/[।॥]+/g, ",").trim()).filter(Boolean).join(". ") + ".";
}

export function SpeechPlayer({ refLabel, texts, nextHref, prevHref }: { refLabel: string; texts: Texts; nextHref?: string; prevHref?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const voices = useVoices();
  const isSupported = useSupported();
  const initialKind = MODES.some((m) => m.kind === params.get("voice")) ? (params.get("voice") as SpeechKind) : "sanskrit";
  const [kind, setKind] = useState<SpeechKind>(initialKind);
  const [speaking, setSpeaking] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [continuous, setContinuous] = useState(params.get("continuous") === "1");
  const [notice, setNotice] = useState<string | null>(null);
  const state = useRef({ repeat, continuous, kind, stopped: false });
  useEffect(() => { Object.assign(state.current, { repeat, continuous, kind }); }, [repeat, continuous, kind]);

  const mode = MODES.find((m) => m.kind === kind)!;
  const voice = pickVoice(voices, mode.langs);
  const text = speakable(kind, texts);

  const speak = () => {
    if (!supported() || !text) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    state.current.stopped = false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = voice?.lang ?? mode.langs[0];
    try { if (voice) u.voice = voice; } catch { /* some engines reject a voice object; the language still applies */ }
    u.rate = mode.rate * speed;
    u.onstart = () => { setSpeaking(true); userActions.record(refLabel, "listen"); };
    u.onerror = (e) => { setSpeaking(false); if (e.error !== "interrupted" && e.error !== "canceled") setNotice("Your browser could not speak this text."); };
    u.onend = () => {
      setSpeaking(false);
      if (state.current.stopped) return;
      if (state.current.repeat) speak();
      else if (state.current.continuous && nextHref) router.push(`${nextHref}?autoplay=1&continuous=1&voice=${state.current.kind}`);
    };
    synth.speak(u);
  };
  const stop = () => { state.current.stopped = true; if (supported()) window.speechSynthesis.cancel(); setSpeaking(false); };

  // Autoplay when arriving via "continue to next verse" (browsers may require a click first).
  const autoplayed = useRef(false);
  useEffect(() => {
    if (autoplayed.current || params.get("autoplay") !== "1" || !voices.length) return;
    autoplayed.current = true;
    const t = setTimeout(() => speak(), 300);
    return () => clearTimeout(t);
  });
  useEffect(() => () => { if (supported()) window.speechSynthesis.cancel(); }, []);

  if (!isSupported) {
    return <p className="text-sm text-muted">This browser cannot read text aloud. Try a recent Chrome, Edge or Safari.</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What to listen to">
        {MODES.map((m) => {
          const has = Boolean(speakable(m.kind, texts));
          return (
            <button key={m.kind} type="button" role="radio" aria-checked={kind === m.kind} disabled={!has}
              onClick={() => { stop(); setKind(m.kind); setNotice(null); }}
              className={`rounded-full border px-3 py-1 text-xs ${kind === m.kind ? "border-navy bg-navy text-cream" : "border-sand text-navy"} disabled:cursor-not-allowed disabled:opacity-50`}>
              {m.en} <span lang="mr">· {m.mr}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center gap-3">
        {prevHref && <a href={prevHref} className="rounded-md px-2 py-1 text-navy hover:bg-parchment" aria-label="Previous verse">⏮</a>}
        <button type="button" onClick={speaking ? stop : speak} disabled={!text}
          className="rounded-full bg-saffron px-5 py-2 font-medium text-white disabled:opacity-50" aria-label={speaking ? "Stop" : "Listen"}>
          {speaking ? "Stop" : "▶ Listen"}
        </button>
        {nextHref && <a href={nextHref} className="rounded-md px-2 py-1 text-navy hover:bg-parchment" aria-label="Next verse">⏭</a>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <label className="flex items-center gap-2">Speed
          <select value={speed} onChange={(e) => { stop(); setSpeed(Number(e.target.value)); }} className="rounded border border-sand bg-cream px-2 py-1">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeat verse</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} /> Continue to next verse</label>
      </div>
      <p className="mt-2 text-xs text-muted">
        Computer voice from your device{voice ? ` (${voice.name})` : ""} — not a human recitation; Sanskrit pronunciation may be imperfect.
        {!voice && voices.length > 0 && (kind === "marathi" ? " No Marathi voice is installed on this device; the default voice is used." : kind !== "english" ? " No Hindi/Marathi voice is installed on this device; install one in your system's language settings for better Sanskrit." : "")}
      </p>
      {notice && <p role="alert" className="mt-1 text-sm text-red-800">{notice}</p>}
    </div>
  );
}
