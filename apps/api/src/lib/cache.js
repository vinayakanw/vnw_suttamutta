// Stale-while-revalidate cache with in-flight request coalescing.
//
//  age <= ttl          -> "fresh"  : served from memory
//  ttl < age <= stale  -> "stale"  : served instantly, refreshed in the background
//  age > stale / miss  -> "miss"   : caller waits for the loader
//  loader throws       -> serve any previous value (<= hardMax old) as "stale-error", else rethrow
//
// This is what keeps the app fast AND honest: users never wait on slow publishers, and when
// upstreams fail we say so (state + fetchedAt) instead of inventing content.

export class SwrCache {
  constructor({ ttlMs = 90_000, staleMs = 15 * 60_000, hardMaxMs = 24 * 3_600_000, max = 400, now = () => Date.now() } = {}) {
    Object.assign(this, { ttlMs, staleMs, hardMaxMs, max, now });
    this.map = new Map();
    this.inflight = new Map();
    this.requestedAt = new Map();
  }

  peek(key) { return this.map.get(key) || null; }

  /** Keys requested recently (used by the background warmer). */
  hotKeys(withinMs = 30 * 60_000) {
    const cutoff = this.now() - withinMs;
    return [...this.requestedAt].filter(([, t]) => t >= cutoff).map(([k]) => k);
  }

  _refresh(key, loader) {
    if (this.inflight.has(key)) return this.inflight.get(key);
    const p = (async () => {
      try {
        const value = await loader();
        this._set(key, value);
        return this.map.get(key);
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, p);
    return p;
  }

  _set(key, value) {
    this.map.delete(key);
    this.map.set(key, { value, at: this.now() });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
  }

  /** @returns {Promise<{value:any, state:'fresh'|'stale'|'miss'|'stale-error', fetchedAt:number, error?:Error}>} */
  async get(key, loader, { ttlMs = this.ttlMs, staleMs = this.staleMs } = {}) {
    this.requestedAt.set(key, this.now());
    const hit = this.map.get(key);
    const age = hit ? this.now() - hit.at : Infinity;

    if (hit && age <= ttlMs) return { value: hit.value, state: 'fresh', fetchedAt: hit.at };

    if (hit && age <= staleMs) {
      this._refresh(key, loader).catch(() => {}); // background; errors surface via source health
      return { value: hit.value, state: 'stale', fetchedAt: hit.at };
    }

    try {
      const fresh = await this._refresh(key, loader);
      return { value: fresh.value, state: 'miss', fetchedAt: fresh.at };
    } catch (error) {
      if (hit && age <= this.hardMaxMs) return { value: hit.value, state: 'stale-error', fetchedAt: hit.at, error };
      throw error;
    }
  }
}
