/** Original decorative SVG motifs (no third-party artwork). */
export function Lotus({ className = "", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} role={title ? "img" : "presentation"} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
        <path d="M32 6c5 7 6 16 0 26-6-10-5-19 0-26z" />
        <path d="M32 32c-4-9-11-15-20-16 1 9 9 15 20 16z" />
        <path d="M32 32c4-9 11-15 20-16-1 9-9 15-20 16z" />
        <path d="M32 33c-8-3-17-3-26 1 8 4 17 4 26-1z" />
        <path d="M32 33c8-3 17-3 26 1-8 4-17 4-26-1z" />
      </g>
    </svg>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-gold ${className}`} aria-hidden>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60" />
      <Lotus className="h-5 w-8" />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60" />
    </div>
  );
}

/** Stylised chariot wheel with Kurukshetra horizon — an original illustration placeholder
 *  until commissioned Krishna–Arjuna artwork is licensed. */
export function ChariotScene({ className = "" }: { className?: string }) {
  const spokes = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
  return (
    <svg viewBox="0 0 320 220" className={className} role="img" aria-labelledby="chariot-title">
      <title id="chariot-title">A chariot wheel at sunrise over the field of Kurukṣetra</title>
      <defs>
        <radialGradient id="sun" cx="50%" cy="100%" r="70%">
          <stop offset="0%" stopColor="#e9b872" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fbf6ec" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="320" height="220" fill="url(#sun)" />
      <path d="M0 178 Q80 160 160 172 T320 166 V220 H0z" fill="#e7d9bd" />
      <path d="M0 192 Q90 180 170 190 T320 186 V220 H0z" fill="#d9c7a3" />
      <g transform="translate(160 118)" stroke="#1b2a4a" fill="none">
        <circle r="62" strokeWidth="5" />
        <circle r="54" strokeWidth="1.5" stroke="#a8823c" />
        <circle r="12" strokeWidth="4" />
        {spokes.map((a) => (
          <line key={a} x1={Math.cos(a) * 12} y1={Math.sin(a) * 12} x2={Math.cos(a) * 54} y2={Math.sin(a) * 54} strokeWidth="3" />
        ))}
      </g>
      <g fill="#b8651f" opacity="0.85">
        <path d="M262 40 v42" stroke="#1b2a4a" strokeWidth="2" />
        <path d="M262 40 l26 8 -26 8z" />
      </g>
    </svg>
  );
}
