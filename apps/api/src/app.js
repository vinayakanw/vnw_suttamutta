// HTTP application factory. Pure wiring: all business logic lives in news/, lib/, store/.
import crypto from 'node:crypto';
import { ApiError, createRouter, readJson, sendJson } from './lib/server.js';
import { createRateLimiter } from './lib/rateLimit.js';
import { hashPassword, verifyPassword, burnTime } from './lib/password.js';
import { signToken, verifyToken } from './lib/token.js';
import { CATEGORIES, CATEGORY_IDS } from './news/classify.js';
import { rankImportant } from './news/importance.js';
import { TOKEN_RE } from './news/notifier.js';
import { createSummarizer } from './news/summarize.js';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const LANGS = new Set(['en', 'kn']);
const REPORT_TYPES = new Set(['bug', 'story', 'source', 'feedback']);

function parseWindow(v) {
  const m = String(v || '').match(/^(\d{1,3})(h|d)?$/);
  return m ? Number(m[1]) * (m[2] === 'd' ? 24 : 1) : undefined;
}

export function createApp({ config, engine, region, store, notifier = null, fetchImpl = globalThis.fetch, log = () => {} }) {
  const router = createRouter();
  const limitGeneral = createRateLimiter({ windowMs: config.rateLimit.windowMs, max: config.rateLimit.max });
  const limitAuth = createRateLimiter({ windowMs: config.rateLimit.windowMs, max: config.rateLimit.authMax });
  const started = Date.now();
  const summarizer = createSummarizer({ url: config.summarizerUrl, fetchImpl, log });

  const publicUser = (u) => ({
    id: u.id, name: u.name, email: u.email, language: u.language || 'en', createdAt: u.createdAt,
    districtId: u.districtId || region.findDistrict(u.legacyDistrict)?.id || null,
  });
  const requireStore = () => { if (!store) throw new ApiError(503, 'ACCOUNTS_DISABLED', 'Accounts are not enabled on this server.'); return store; };

  async function authenticate(ctx) {
    const h = ctx.req.headers.authorization || '';
    const payload = h.startsWith('Bearer ') ? verifyToken(h.slice(7), config.authSecret) : null;
    if (!payload) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    const user = await requireStore().findById(payload.sub);
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    return user;
  }

  // ---------------- meta ----------------
  router.get('/healthz', () => ({ body: { status: 'ok', uptimeSec: Math.floor((Date.now() - started) / 1000), version: config.version } }));
  router.get('/api/health', () => ({ body: { status: 'ok', uptime: Math.floor((Date.now() - started) / 1000) } })); // legacy

  router.get('/api/v1/meta', () => ({
    headers: { 'cache-control': 'public, max-age=300' },
    body: {
      name: 'Suttamutta API', version: config.version, region: region.region.id, serverTime: new Date().toISOString(),
      capabilities: { accounts: !!store, summarize: true, aiSummary: !!config.summarizerUrl, push: !!notifier },
    },
  }));

  router.get('/api/v1/regions', (ctx) => {
    const full = ctx.query.get('full') === '1';
    const r = region.region;
    return {
      headers: { 'cache-control': 'public, max-age=3600' },
      body: { ...r, districts: full ? r.districts : r.districts.map(({ towns, ...d }) => ({ ...d, townCount: towns.length })) },
    };
  });
  router.get('/api/v1/categories', () => ({ headers: { 'cache-control': 'public, max-age=3600' }, body: { categories: CATEGORIES } }));
  router.get('/api/v1/sources', () => ({ headers: { 'cache-control': 'public, max-age=30' }, body: { sources: engine.sourceHealth() } }));

  // ---------------- news ----------------
  const feedParams = (q) => ({
    district: q.get('district') || undefined, scope: q.get('scope') || undefined, lang: q.get('lang') || undefined,
    category: q.get('category') || undefined, windowHours: parseWindow(q.get('window')), sort: q.get('sort') || undefined,
    sources: q.get('sources') || undefined, q: q.get('q') || undefined, limit: q.get('limit') || undefined, offset: q.get('offset') || undefined,
  });
  const upstreamGuard = async (fn) => {
    try { return await fn(); }
    catch (e) {
      if (e.code === 'UPSTREAM_UNAVAILABLE') throw new ApiError(503, e.code, e.message, { headers: { 'retry-after': '30' } });
      throw e;
    }
  };
  const districtGuard = (q) => {
    const d = q.get('district');
    if (d && !region.findDistrict(d)) throw new ApiError(400, 'UNKNOWN_DISTRICT', `Unknown district "${d.slice(0, 40)}". See /api/v1/regions.`);
  };

  router.get('/api/v1/feed', (ctx) => upstreamGuard(async () => {
    districtGuard(ctx.query);
    const data = await engine.query(feedParams(ctx.query));
    return { body: data, etag: `${data.fetchedAt}|${data.status}|${data.total}|${data.offset}|${data.items.map((i) => i.id).join(',')}`, headers: { 'cache-control': 'public, max-age=15, stale-while-revalidate=45' } };
  }));

  router.get('/api/v1/feed/updates', (ctx) => upstreamGuard(async () => {
    districtGuard(ctx.query);
    const since = ctx.query.get('since');
    if (!since || Number.isNaN(Date.parse(since))) throw new ApiError(400, 'BAD_SINCE', '`since` must be an ISO-8601 timestamp.');
    return { body: await engine.updates(feedParams(ctx.query), since), headers: { 'cache-control': 'no-store' } };
  }));

  // "Must-know today" / Trending: the same importance score the app uses, with the reasons.
  router.get('/api/v1/trending', (ctx) => upstreamGuard(async () => {
    districtGuard(ctx.query);
    const p = { ...feedParams(ctx.query), windowHours: parseWindow(ctx.query.get('window')) ?? 24, limit: 50, offset: 0, sort: 'latest' };
    const data = await engine.query(p);
    const limit = Math.min(20, Math.max(1, Number(ctx.query.get('limit')) || 10));
    const ranked = rankImportant(data.items, { districtId: data.query.district, hours: p.windowHours, limit });
    return { headers: { 'cache-control': 'public, max-age=30' }, body: { status: data.status, fetchedAt: data.fetchedAt, items: ranked.map((r) => ({ story: r.story, score: Math.round(r.score * 100) / 100, reasons: r.reasons })) } };
  }));

  // One story by id (notification deep links when the app has never seen it).
  router.get('/api/v1/stories/:id', (ctx) => {
    const story = engine.findStory(ctx.params.id);
    if (!story) throw new ApiError(404, 'STORY_NOT_FOUND', 'That story is no longer available.');
    return { headers: { 'cache-control': 'public, max-age=60' }, body: { story } };
  });

  // Push device registry (optional feature; idempotent; devices re-register on every app start).
  const validateDevice = (b) => {
    if (!notifier) throw new ApiError(501, 'NOT_ENABLED', 'Push notifications are not enabled on this server.');
    if (typeof b?.token !== 'string' || !TOKEN_RE.test(b.token)) throw new ApiError(400, 'INVALID_TOKEN', 'Not a valid Expo push token.');
  };
  router.put('/api/v1/devices', (ctx) => {
    const b = ctx.body; validateDevice(b);
    const d = b.districtId ? region.findDistrict(b.districtId) : null;
    if (b.districtId && !d) throw new ApiError(400, 'UNKNOWN_DISTRICT', 'Unknown district.');
    const prefs = b.prefs ?? {};
    const categories = Array.isArray(prefs.categories) ? prefs.categories : [];
    if (categories.length > 20 || categories.some((c) => !CATEGORY_IDS.has(c))) throw new ApiError(400, 'INVALID_CATEGORY', 'Unknown topic in preferences.');
    const tz = Number(prefs.tzOffsetMin ?? 0);
    if (!Number.isFinite(tz) || Math.abs(tz) > 840) throw new ApiError(400, 'INVALID_TIMEZONE', 'Invalid timezone offset.');
    notifier.register({ token: b.token, districtId: d?.id ?? null, language: LANGS.has(b.language) ? b.language : 'en', prefs: { categories, breakingOnly: !!prefs.breakingOnly, quietHours: !!prefs.quietHours, tzOffsetMin: tz } });
    return { status: 204, body: null };
  });
  router.delete('/api/v1/devices', (ctx) => { validateDevice(ctx.body); notifier.unregister(ctx.body.token); return { status: 204, body: null }; });

  // Legacy v0 endpoints (read-only, deprecated): keeps already-installed old builds working.
  router.get('/api/districts', () => ({ body: { state: 'Karnataka', districts: region.districts.map((d) => d.name) } }));
  router.get('/api/news', (ctx) => upstreamGuard(async () => {
    const q = ctx.query;
    const data = await engine.query({ district: q.get('district') || undefined, category: q.get('category') === 'general' ? undefined : q.get('category') || undefined, lang: q.get('lang') === 'kn' ? 'kn' : q.get('lang') === 'en' ? 'en' : 'all', scope: q.get('district') ? 'nearby' : 'state', limit: 50 });
    return {
      headers: { deprecation: 'true' },
      body: {
        status: 'ok', totalResults: data.items.length,
        articles: data.items.map((s) => ({ title: s.title, description: s.summary || '', content: s.summary || '', url: s.url, urlToImage: s.image, publishedAt: s.publishedAt, source: { name: s.source.name } })),
      },
    };
  }));

  // Always succeeds for valid input: AI when available, extractive (verbatim key sentences) otherwise.
  router.post('/api/v1/summarize', async (ctx) => {
    const { text } = ctx.body || {};
    if (typeof text !== 'string' || text.trim().length < 200) throw new ApiError(400, 'TEXT_TOO_SHORT', 'Provide at least 200 characters of article text.');
    return { body: await summarizer.summarize(text) };
  }, { auth: 'strict-limit' });

  router.post('/api/v1/reports', async (ctx) => {
    const b = ctx.body || {};
    const type = typeof b.type === 'string' ? b.type.trim().toLowerCase() : '';
    const message = typeof b.message === 'string' ? b.message.trim() : '';
    if (!REPORT_TYPES.has(type)) throw new ApiError(400, 'INVALID_REPORT_TYPE', 'Choose a valid report category.');
    if (message.length < 10 || message.length > 1000) throw new ApiError(400, 'INVALID_MESSAGE', 'Enter between 10 and 1000 characters.');
    const trim = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
    const d = b.districtId ? region.findDistrict(b.districtId) : null;
    const entry = {
      type,
      message,
      contact: trim(b.contact, 120),
      storyId: trim(b.storyId, 64),
      storyTitle: trim(b.storyTitle, 240),
      storySource: trim(b.storySource, 80),
      districtId: d?.id || null,
      language: LANGS.has(b.language) ? b.language : 'en',
      appVersion: trim(b.appVersion, 32),
      platform: trim(b.platform, 32),
    };
    const saved = store?.saveReport
      ? await store.saveReport(entry)
      : { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    log('report-received', { id: saved.id, type: entry.type, storyId: entry.storyId, districtId: entry.districtId });
    return { status: 201, body: saved };
  }, { auth: 'strict-limit' });

  // ---------------- accounts (optional) ----------------
  router.post('/api/v1/auth/signup', async (ctx) => {
    const s = requireStore();
    const { name, email, password, districtId, language } = ctx.body || {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanName || cleanName.length > 60) throw new ApiError(400, 'INVALID_NAME', 'Enter your name (up to 60 characters).');
    if (!EMAIL_RE.test(cleanEmail)) throw new ApiError(400, 'INVALID_EMAIL', 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new ApiError(400, 'WEAK_PASSWORD', 'Password must be 8 to 128 characters.');
    const d = districtId ? region.findDistrict(districtId) : null;
    if (districtId && !d) throw new ApiError(400, 'UNKNOWN_DISTRICT', 'Unknown district.');

    const user = await s.create({ name: cleanName, email: cleanEmail, passwordHash: await hashPassword(password), districtId: d?.id || null, language: LANGS.has(language) ? language : 'en' });
    if (!user) throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    return { status: 201, body: { token: signToken(user.id, config.authSecret, config.tokenTtlSec), user: publicUser(user) } };
  }, { auth: 'strict-limit' });

  router.post('/api/v1/auth/login', async (ctx) => {
    const s = requireStore();
    const { email, password } = ctx.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!cleanEmail || typeof password !== 'string' || !password) throw new ApiError(400, 'MISSING_FIELDS', 'Email and password are required.');
    const user = await s.findByEmail(cleanEmail);
    if (!user) { await burnTime(password); throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.'); }
    const { ok, needsRehash } = await verifyPassword(password, { hash: user.passwordHash, salt: user.salt });
    if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
    if (needsRehash) await s.update(user.id, { passwordHash: await hashPassword(password) }); // silent upgrade of v0 hashes
    return { body: { token: signToken(user.id, config.authSecret, config.tokenTtlSec), user: publicUser(user) } };
  }, { auth: 'strict-limit' });

  router.get('/api/v1/me', async (ctx) => ({ headers: { 'cache-control': 'no-store' }, body: { user: publicUser(await authenticate(ctx)) } }));
  router.patch('/api/v1/me', async (ctx) => {
    const user = await authenticate(ctx);
    const { name, districtId, language } = ctx.body || {};
    const patch = {};
    if (name !== undefined) { if (typeof name !== 'string' || !name.trim() || name.length > 60) throw new ApiError(400, 'INVALID_NAME', 'Invalid name.'); patch.name = name.trim(); }
    if (districtId !== undefined) { const d = districtId === null ? null : region.findDistrict(districtId); if (districtId !== null && !d) throw new ApiError(400, 'UNKNOWN_DISTRICT', 'Unknown district.'); patch.districtId = d?.id || null; }
    if (language !== undefined) { if (!LANGS.has(language)) throw new ApiError(400, 'INVALID_LANGUAGE', 'Language must be "en" or "kn".'); patch.language = language; }
    return { body: { user: publicUser(await store.update(user.id, patch)) } };
  });
  router.delete('/api/v1/me', async (ctx) => {
    const user = await authenticate(ctx);
    await store.deleteById(user.id);
    return { status: 204, body: null };
  });

  // ---------------- request pipeline ----------------
  const clientIp = (req) => (config.trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '') || req.socket.remoteAddress || 'unknown';
  const allowOrigin = (origin) => (config.corsOrigins.includes('*') ? '*' : config.corsOrigins.includes(origin) ? origin : null);

  async function handler(req, res) {
    const baseHeaders = {
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-resource-policy': 'cross-origin',
      'x-frame-options': 'DENY', 'permissions-policy': 'geolocation=(), camera=(), microphone=()',
    };
    const origin = allowOrigin(req.headers.origin || '');
    if (origin) Object.assign(baseHeaders, { 'access-control-allow-origin': origin, 'access-control-expose-headers': 'etag, retry-after, x-ratelimit-remaining' });

    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { ...baseHeaders, 'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type, authorization, if-none-match', 'access-control-max-age': '86400' });
        return res.end();
      }
      const url = new URL(req.url, 'http://localhost');
      const method = req.method === 'HEAD' ? 'GET' : req.method;
      const { route, params, pathMatched } = router.match(method, url.pathname);
      if (!route) throw pathMatched ? new ApiError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed.') : new ApiError(404, 'NOT_FOUND', 'No such endpoint.');

      const rl = (route.opts.auth ? limitAuth : limitGeneral)(`${route.opts.auth ? 'a' : 'g'}:${clientIp(req)}`);
      baseHeaders['x-ratelimit-remaining'] = String(rl.remaining);
      if (!rl.allowed) throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please slow down.', { headers: { 'retry-after': String(rl.retryAfterSec) } });

      const ctx = { req, res, query: url.searchParams, params, body: null };
      const hasBody = method === 'POST' || method === 'PATCH' || method === 'PUT' || (method === 'DELETE' && (req.headers['content-type'] || Number(req.headers['content-length']) > 0));
      if (hasBody) ctx.body = await readJson(req);
      if (route.opts.auth === true) await authenticate(ctx);

      const out = await route.handler(ctx);
      return sendJson(req, res, out.status || 200, out.body, { ...baseHeaders, ...out.headers }, { etag: out.etag || false });
    } catch (e) {
      const known = e instanceof ApiError;
      if (!known) log('unhandled-error', { message: e.message, stack: e.stack });
      const err = known ? e : new ApiError(500, 'INTERNAL', 'Something went wrong on our side.'); // never leak internals
      return sendJson(req, res, err.status, { error: { code: err.code, message: err.message } }, { ...baseHeaders, 'cache-control': 'no-store', ...(err.extra?.headers || {}) });
    }
  }

  return { handler };
}
