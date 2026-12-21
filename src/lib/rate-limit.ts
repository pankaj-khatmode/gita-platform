/**
 * Fixed-window, in-memory rate limiter. Per server instance only — on Vercel use a shared
 * store (e.g. Upstash Redis or a Supabase table) for global limits. Good enough to stop
 * accidental hammering of the AI endpoint.
 */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = performance.timeOrigin + performance.now()) {
  const b = buckets.get(key);
  if (!b || now >= b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  if (b.count >= limit) return { ok: false, remaining: 0, retryAfterSec: Math.ceil((b.reset - now) / 1000) };
  b.count++;
  return { ok: true, remaining: limit - b.count, retryAfterSec: 0 };
}
