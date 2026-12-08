// A tiny, dependency-free HTTP framework: routing with :params, JSON bodies, gzip, ETag, error mapping.
// ~100 lines on purpose; the API surface is small and this keeps cold starts fast and the attack surface low.
import crypto from 'node:crypto';
import zlib from 'node:zlib';

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) { super(message); this.status = status; this.code = code; this.extra = extra; }
}

export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler, opts = {}) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:([a-z]+)/gi, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ method, re, keys, handler, opts });
  };
  const match = (method, path) => {
    let pathMatched = false;
    for (const r of routes) {
      const m = path.match(r.re);
      if (!m) continue;
      pathMatched = true;
      if (r.method !== method) continue;
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
      return { route: r, params };
    }
    return { route: null, pathMatched };
  };
  return {
    get: (p, h, o) => add('GET', p, h, o), post: (p, h, o) => add('POST', p, h, o), patch: (p, h, o) => add('PATCH', p, h, o),
    put: (p, h, o) => add('PUT', p, h, o), delete: (p, h, o) => add('DELETE', p, h, o),
    match,
  };
}

export async function readJson(req, maxBytes = 32 * 1024) {
  const ct = req.headers['content-type'] || '';
  if (!/application\/json/i.test(ct)) throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send JSON with Content-Type: application/json.');
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > maxBytes) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large.');
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new ApiError(400, 'BAD_JSON', 'Request body is not valid JSON.'); }
}

/** Send JSON with optional gzip + weak ETag (304 when the client already has it). */
export function sendJson(req, res, status, body, headers = {}, { etag = false } = {}) {
  if (status === 204) { res.writeHead(204, headers); return res.end(); }
  let payload = Buffer.from(JSON.stringify(body));
  const out = { 'content-type': 'application/json; charset=utf-8', vary: 'Accept-Encoding, Origin', ...headers };

  if (etag && status === 200) {
    // `etag` may be a string of stable content identity (preferred: volatile fields like timestamps stay out of it).
    const basis = typeof etag === 'string' ? Buffer.from(etag) : payload;
    const tag = `W/"${crypto.createHash('sha1').update(basis).digest('base64url').slice(0, 20)}"`;
    out.etag = tag;
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, out); return res.end(); }
  }
  if (payload.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    payload = zlib.gzipSync(payload, { level: 5 });
    out['content-encoding'] = 'gzip';
  }
  out['content-length'] = payload.length;
  res.writeHead(status, out);
  res.end(req.method === 'HEAD' ? undefined : payload);
}
