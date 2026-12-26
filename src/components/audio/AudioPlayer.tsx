"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AudioKind, AudioTrack } from "@/lib/content/types";
import { getUserData, userActions } from "@/lib/user-store";

type Group = "sanskrit" | "marathi" | "english";
const GROUPS: { id: Group; label: string; lang?: string }[] = [
  { id: "sanskrit", label: "संस्कृत", lang: "sa" },
  { id: "marathi", label: "मराठी", lang: "mr" },
  { id: "english", label: "English" },
];
const KINDS: { kind: AudioKind; group: Group; en: string }[] = [
  { kind: "sanskrit", group: "sanskrit", en: "Chanting" },
  { kind: "sanskrit_slow", group: "sanskrit", en: "Slow pronunciation" },
  { kind: "marathi", group: "marathi", en: "Translation" },
  { kind: "marathi_bhavarth", group: "marathi", en: "Bhāvārtha" },
  { kind: "english", group: "english", en: "Translation" },
  { kind: "english_explanation", group: "english", en: "Explanation" },
];
const SPEEDS = [0.75, 0.9, 1, 1.1, 1.25, 1.5];
const isKind = (k: string | null): k is AudioKind => KINDS.some((x) => x.kind === k);

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

type Props = {
  refLabel: string;
  title: string;
  tracks: AudioTrack[];
  prevHref?: string;
  nextHref?: string;
};

export function AudioPlayer({ refLabel, title, tracks, prevHref, nextHref }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const audio = useRef<HTMLAudioElement>(null);
  const available = new Map(tracks.map((t) => [t.kind, t]));
  const requested = params.get("kind");
  const initial = isKind(requested) && available.has(requested) ? requested : KINDS.find((k) => available.has(k.kind))?.kind;
  const [kind, setKind] = useState<AudioKind | undefined>(initial);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [continuous, setContinuous] = useState(params.get("continuous") === "1");
  const [error, setError] = useState<string | null>(null);
  const track = kind ? available.get(kind) : undefined;
  const group = KINDS.find((k) => k.kind === kind)?.group;

  useEffect(() => { if (audio.current) audio.current.playbackRate = speed; }, [speed, track]);
  useEffect(() => { if (audio.current) audio.current.loop = repeat; }, [repeat, track]);
  useEffect(() => { if (audio.current) audio.current.volume = volume; }, [volume, track]);

  const withState = (href: string, autoplay: boolean) => {
    const q = new URLSearchParams();
    if (kind) q.set("kind", kind);
    if (autoplay) q.set("autoplay", "1");
    if (continuous) q.set("continuous", "1");
    return `${href}?${q}`;
  };

  // Media Session: lock-screen / background controls where supported
  useEffect(() => {
    if (!track || !("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: `Bhagavad Gītā ${refLabel}`, artist: track.artist, album: title });
    navigator.mediaSession.setActionHandler("play", () => audio.current?.play());
    navigator.mediaSession.setActionHandler("pause", () => audio.current?.pause());
    navigator.mediaSession.setActionHandler("previoustrack", prevHref ? () => router.push(withState(prevHref, true)) : null);
    navigator.mediaSession.setActionHandler("nexttrack", nextHref ? () => router.push(withState(nextHref, true)) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, refLabel, title, prevHref, nextHref, router, continuous]);

  if (!tracks.length) {
    return (
      <section aria-label="Audio" className="rounded-xl border border-sand bg-white/80 p-4 shadow-sm">
        <p className="text-sm text-muted">
          Audio for verse {refLabel} is being prepared: Sanskrit chanting by a human reciter, and Marathi and English narration.
          <span lang="mr" className="block"> या श्लोकाचे ध्वनिमुद्रण तयार केले जात आहे.</span>
        </p>
      </section>
    );
  }

  const select = (k: AudioKind) => { setKind(k); setPlaying(false); setTime(0); setError(null); };
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setError("Playback was blocked by the browser. Press play again."));
    else el.pause();
  };
  const skip = (d: number) => { const el = audio.current; if (el) el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + d)); };
  const btn = "rounded-md px-2 py-2 sm:px-3 text-navy hover:bg-parchment disabled:opacity-40";

  return (
    <section aria-label="Audio player" className="rounded-xl border border-sand bg-white/80 p-4 shadow-sm">
      <div className="flex gap-1 border-b border-sand" role="tablist" aria-label="Language">
        {GROUPS.map((g) => {
          const first = KINDS.find((k) => k.group === g.id && available.has(k.kind));
          return (
            <button
              key={g.id} type="button" role="tab" lang={g.lang}
              aria-selected={group === g.id} disabled={!first}
              onClick={() => first && select(first.kind)}
              title={first ? undefined : "Not available yet"}
              className={`-mb-px border-b-2 px-4 py-2 text-sm ${group === g.id ? "border-saffron font-medium text-navy" : "border-transparent text-muted"} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {g.label}{!first && <span className="sr-only"> — not available yet</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Recording">
        {KINDS.filter((k) => k.group === group).map((k) => {
          const has = available.has(k.kind);
          return (
            <button
              key={k.kind} type="button" role="radio" aria-checked={kind === k.kind} disabled={!has}
              onClick={() => select(k.kind)}
              className={`rounded-full border px-3 py-1 text-xs ${kind === k.kind ? "border-navy bg-navy text-cream" : "border-sand text-navy"} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {k.en}{!has && " — not available yet"}
            </button>
          );
        })}
      </div>
      {!available.has("sanskrit") && (
        <p className="mt-2 text-xs text-muted">Sanskrit chanting will be added from a human reciter; it is not machine-generated.</p>
      )}

      {track && (
        <>
          <audio
            key={track.url}
            ref={audio}
            src={track.url}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              setDuration(el.duration);
              el.playbackRate = speed;
              el.volume = volume;
              const saved = getUserData().audioPositions[track.url];
              if (params.get("autoplay") === "1") el.play().catch(() => setPlaying(false));
              else if (saved && saved < el.duration - 2) { el.currentTime = saved; setTime(saved); }
            }}
            onDurationChange={(e) => setDuration(e.currentTarget.duration)}
            onPlay={() => { setPlaying(true); userActions.record(refLabel, "listen"); }}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setTime(t);
              if (Math.floor(t) % 5 === 0) userActions.setAudioPosition(track.url, t);
            }}
            onEnded={() => {
              userActions.setAudioPosition(track.url, 0);
              if (continuous && nextHref) router.push(withState(nextHref, true));
            }}
            onError={() => setError("This recording could not be loaded.")}
          />
          <div className="mt-4 flex items-center gap-1 sm:gap-2">
            <button type="button" className={btn} disabled={!prevHref} onClick={() => prevHref && router.push(withState(prevHref, playing))} aria-label="Previous verse">⏮</button>
            <button type="button" className={btn} onClick={() => skip(-10)} aria-label="Back 10 seconds">−10s</button>
            <button type="button" onClick={toggle} className="rounded-full bg-saffron px-5 py-2 font-medium text-white" aria-label={playing ? "Pause" : "Play"}>
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className={btn} onClick={() => skip(10)} aria-label="Forward 10 seconds">+10s</button>
            <button type="button" className={btn} disabled={!nextHref} onClick={() => nextHref && router.push(withState(nextHref, playing))} aria-label="Next verse">⏭</button>
            <span className="ml-auto whitespace-nowrap tabular-nums text-sm text-muted" aria-live="off">{fmt(time)} / {fmt(duration)}</span>
          </div>
          <input
            type="range" min={0} max={duration || 0} step={0.1} value={time}
            onChange={(e) => { if (audio.current) audio.current.currentTime = Number(e.target.value); }}
            className="mt-3 h-2 w-full accent-saffron" aria-label="Seek"
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <label className="flex items-center gap-2">Speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded border border-sand bg-cream px-2 py-1">
                {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2">Volume
              <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="w-24 accent-saffron" aria-label="Volume" />
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeat verse</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} /> Continue through chapter</label>
          </div>
          <p className="mt-2 text-xs text-muted">
            {track.origin === "ai" && <span className="mr-2 rounded bg-parchment px-1.5 py-0.5 font-medium text-navy">AI narration</span>}
            {track.artist} · {track.license}
          </p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </section>
  );
}
