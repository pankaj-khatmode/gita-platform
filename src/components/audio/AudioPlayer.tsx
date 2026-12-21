"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AudioKind, AudioTrack } from "@/lib/content/types";
import { getUserData, userActions } from "@/lib/user-store";

const KINDS: { kind: AudioKind; en: string; mr: string }[] = [
  { kind: "sanskrit", en: "Sanskrit recitation", mr: "संस्कृत पठण" },
  { kind: "sanskrit_slow", en: "Slow pronunciation", mr: "सावकाश उच्चार" },
  { kind: "marathi", en: "Marathi meaning", mr: "मराठी अर्थ" },
  { kind: "english", en: "English meaning", mr: "इंग्रजी अर्थ" },
];
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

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
  const firstKind = KINDS.find((k) => available.has(k.kind))?.kind;
  const [kind, setKind] = useState<AudioKind | undefined>(firstKind);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [repeat, setRepeat] = useState(false);
  const [continuous, setContinuous] = useState(params.get("continuous") === "1");
  const [error, setError] = useState<string | null>(null);
  const track = kind ? available.get(kind) : undefined;

  useEffect(() => { if (audio.current) audio.current.playbackRate = speed; }, [speed, track]);
  useEffect(() => { if (audio.current) audio.current.loop = repeat; }, [repeat, track]);

  // Media Session: lock-screen / background controls where supported
  useEffect(() => {
    if (!track || !("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: `Bhagavad Gītā ${refLabel}`, artist: track.artist, album: title });
    navigator.mediaSession.setActionHandler("play", () => audio.current?.play());
    navigator.mediaSession.setActionHandler("pause", () => audio.current?.pause());
    navigator.mediaSession.setActionHandler("previoustrack", prevHref ? () => router.push(prevHref) : null);
    navigator.mediaSession.setActionHandler("nexttrack", nextHref ? () => router.push(nextHref) : null);
  }, [track, refLabel, title, prevHref, nextHref, router]);

  if (!tracks.length) {
    return (
      <section aria-label="Audio" className="rounded-xl border border-dashed border-sand bg-cream p-4">
        <p className="font-medium text-navy">Audio</p>
        <p className="mt-1 text-sm text-muted">
          No recording of verse {refLabel} is available yet. We only publish recordings by identified, licensed reciters — none has been added for this verse.
        </p>
        <p lang="mr" className="mt-1 text-sm text-muted">या श्लोकाचे ध्वनिमुद्रण अद्याप उपलब्ध नाही.</p>
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Audio availability">
          {KINDS.map((k) => (
            <li key={k.kind} className="rounded-full border border-sand px-2 py-0.5 text-xs text-muted">
              {k.en}: <span className="font-medium">not available</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setError("Playback was blocked by the browser. Press play again."));
    else el.pause();
  };

  return (
    <section aria-label="Audio player" className="rounded-xl border border-sand bg-white/80 p-4 shadow-sm">
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Recording">
        {KINDS.map((k) => {
          const has = available.has(k.kind);
          return (
            <button
              key={k.kind}
              type="button"
              role="radio"
              aria-checked={kind === k.kind}
              disabled={!has}
              onClick={() => { setKind(k.kind); setPlaying(false); setTime(0); }}
              className={`rounded-full border px-3 py-1 text-xs ${kind === k.kind ? "border-navy bg-navy text-cream" : "border-sand text-navy"} disabled:cursor-not-allowed disabled:opacity-50`}
              title={has ? undefined : "Not available yet"}
            >
              {k.en}{!has && " — not available"}
            </button>
          );
        })}
      </div>

      {track && (
        <>
          <audio
            ref={audio}
            src={track.url}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              setDuration(el.duration);
              el.playbackRate = speed;
              const saved = getUserData().audioPositions[track.url];
              if (params.get("autoplay") === "1") el.play().catch(() => setPlaying(false));
              else if (saved && saved < el.duration - 2) el.currentTime = saved;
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
              if (continuous && nextHref) router.push(`${nextHref}?autoplay=1&continuous=1`);
            }}
            onError={() => setError("This recording could not be loaded.")}
          />
          <div className="mt-4 flex items-center gap-3">
            {prevHref && <a href={prevHref} className="rounded-md px-2 py-1 text-navy hover:bg-parchment" aria-label="Previous verse">⏮</a>}
            <button type="button" onClick={toggle} className="rounded-full bg-saffron px-5 py-2 font-medium text-white" aria-label={playing ? "Pause" : "Play"}>
              {playing ? "Pause" : "Play"}
            </button>
            {nextHref && <a href={nextHref} className="rounded-md px-2 py-1 text-navy hover:bg-parchment" aria-label="Next verse">⏭</a>}
            <span className="ml-auto tabular-nums text-sm text-muted" aria-live="off">{fmt(time)} / {fmt(duration)}</span>
          </div>
          <input
            type="range" min={0} max={duration || 0} step={0.1} value={time}
            onChange={(e) => { if (audio.current) audio.current.currentTime = Number(e.target.value); }}
            className="mt-3 w-full accent-saffron" aria-label="Seek"
          />
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">Speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded border border-sand bg-cream px-2 py-1">
                {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeat verse</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={continuous} onChange={(e) => setContinuous(e.target.checked)} /> Continue to next verse</label>
          </div>
          <p className="mt-2 text-xs text-muted">Recording: {track.artist} · {track.license}</p>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </section>
  );
}
