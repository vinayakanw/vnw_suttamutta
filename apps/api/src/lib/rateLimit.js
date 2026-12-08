// Fixed-window in-memory rate limiter (per process). Good enough for a single Render instance;
// swap for Redis if you scale horizontally (see docs/architecture.md).
export function createRateLimiter({ windowMs, max, now = () => Date.now() }) {
  const hits = new Map();
  return function hit(key) {
    const t = now();
    let e = hits.get(key);
    if (!e || e.reset <= t) { e = { count: 0, reset: t + windowMs }; hits.set(key, e); }
    e.count += 1;
    if (hits.size > 20_000) for (const [k, v] of hits) if (v.reset <= t) hits.delete(k);
    return { allowed: e.count <= max, remaining: Math.max(0, max - e.count), retryAfterSec: Math.ceil((e.reset - t) / 1000) };
  };
}
