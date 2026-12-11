/**
 * Fixed-window rate limiter kept in memory.
 * On serverless hosts each instance keeps its own counts, so this is a first line of
 * defence; for strict global limits swap in a shared store (e.g. Upstash Redis).
 */
type Bucket = { count: number; resetAt: number };

const MAX_KEYS = 10_000;

export function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();

  return function check(key: string, now = Date.now()) {
    let b = buckets.get(key);
    if (!b || now >= b.resetAt) {
      if (buckets.size >= MAX_KEYS) {
        for (const [k, v] of buckets) if (now >= v.resetAt) buckets.delete(k);
        if (buckets.size >= MAX_KEYS) buckets.clear();
      }
      b = { count: 0, resetAt: now + windowMs };
      buckets.set(key, b);
    }
    b.count += 1;
    const ok = b.count <= limit;
    return { ok, remaining: Math.max(0, limit - b.count), retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  };
}

/** Company lookups: 30 a minute per signed-in user. */
export const lookupLimiter = createRateLimiter(30, 60_000);
/** Company lookups: 120 a minute per IP address (many people can share one network address). */
export const ipLookupLimiter = createRateLimiter(120, 60_000);
/** Company search as you type: 90 a minute per signed-in user. */
export const searchLimiter = createRateLimiter(90, 60_000);
/** Public share pages and their preview images: 20 a minute per IP address. */
export const shareLimiter = createRateLimiter(20, 60_000);
/** Public share pages for everyone together, per server instance, to protect the market-data quota. */
export const shareGlobalLimiter = createRateLimiter(600, 60 * 60_000);
/** Sign-in attempts: 20 a minute per IP address. */
export const signinLimiter = createRateLimiter(20, 60_000);
/** Saving your own data key in Settings: 6 tries a minute per signed-in user. */
export const keyLimiter = createRateLimiter(6, 60_000);
