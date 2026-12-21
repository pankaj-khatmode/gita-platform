/**
 * Daily verse schedule: a seeded permutation of all 700 verses, so no verse repeats
 * within a 700-day cycle. Each cycle uses a new permutation. Days are counted in
 * India Standard Time (Asia/Kolkata).
 */
export const DAILY_EPOCH = "2026-01-01";
const TOTAL = 700;

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<number, number[]>();
export function permutation(cycle: number): number[] {
  let p = cache.get(cycle);
  if (!p) {
    p = Array.from({ length: TOTAL }, (_, i) => i);
    const rnd = mulberry32(0x6174 + cycle * 7919);
    for (let i = p.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    cache.set(cycle, p);
  }
  return p;
}

/** "YYYY-MM-DD" for the given instant in IST. */
export function dateKeyIST(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function isDateKey(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

export function dayNumber(dateKey: string): number {
  return Math.round((Date.parse(`${dateKey}T00:00:00Z`) - Date.parse(`${DAILY_EPOCH}T00:00:00Z`)) / 86400000);
}

/** Global verse index (0..699) for a date. */
export function dailyVerseIndex(dateKey: string): number {
  const n = dayNumber(dateKey);
  const cycle = Math.floor(n / TOTAL);
  const pos = ((n % TOTAL) + TOTAL) % TOTAL;
  return permutation(cycle)[pos];
}

export function previousDateKeys(dateKey: string, count: number): string[] {
  const base = Date.parse(`${dateKey}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(base - (i + 1) * 86400000).toISOString().slice(0, 10))
    .filter((k) => dayNumber(k) >= 0);
}
