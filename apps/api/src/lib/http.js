// Polite, bounded HTTP fetching for feeds: timeout, size cap, conditional GET (ETag / Last-Modified).
// Only ever called with URLs from our own source registry (never user-supplied), so there is no SSRF surface.

export class HttpError extends Error {
  constructor(message, status) { super(message); this.name = 'HttpError'; this.status = status; }
}

export function createFetcher({ userAgent, timeoutMs = 8000, maxBytes = 3_000_000, fetchImpl = globalThis.fetch } = {}) {
  /** url -> { etag, lastModified, text } */
  const validators = new Map();

  async function fetchText(url, { accept = 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5' } = {}) {
    const prev = validators.get(url);
    const headers = { 'user-agent': userAgent, accept, 'accept-encoding': 'gzip, deflate, br' };
    if (prev?.etag) headers['if-none-match'] = prev.etag;
    if (prev?.lastModified) headers['if-modified-since'] = prev.lastModified;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new Error('timeout')), timeoutMs);
    try {
      const res = await fetchImpl(url, { headers, signal: ctrl.signal, redirect: 'follow' });
      if (res.status === 304 && prev) return { text: prev.text, notModified: true };
      if (!res.ok) throw new HttpError(`HTTP ${res.status}`, res.status);

      const declared = Number(res.headers.get('content-length'));
      if (declared && declared > maxBytes) throw new HttpError('response too large', 413);

      // Stream with a hard cap so a hostile/buggy server cannot exhaust memory.
      if (!res.body) return { text: '', notModified: false };
      const reader = res.body.getReader();
      const chunks = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) { ctrl.abort(); throw new HttpError('response too large', 413); }
        chunks.push(value);
      }
      const text = Buffer.concat(chunks).toString('utf8');
      const etag = res.headers.get('etag');
      const lastModified = res.headers.get('last-modified');
      if (etag || lastModified) validators.set(url, { etag, lastModified, text });
      return { text, notModified: false };
    } catch (err) {
      if (err.name === 'AbortError' || /timeout/.test(String(err?.cause?.message || err.message))) {
        throw new HttpError('timeout', 504);
      }
      if (err instanceof HttpError) throw err;
      throw new HttpError(err.cause?.code || err.message || 'network error', 502);
    } finally {
      clearTimeout(timer);
    }
  }

  return { fetchText };
}

/** Run async tasks with bounded concurrency; never rejects (returns settled results in order). */
export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      try { results[i] = { ok: true, value: await fn(items[i], i) }; }
      catch (error) { results[i] = { ok: false, error }; }
    }
  });
  await Promise.all(workers);
  return results;
}
