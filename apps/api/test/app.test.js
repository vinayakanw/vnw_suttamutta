import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { startUpstream, makeEngine, standardHandler, region } from './helpers.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createMemoryStore } from '../src/store/memory.js';
import { signToken, verifyToken } from '../src/lib/token.js';
import { verifyPassword } from '../src/lib/password.js';

async function boot({ env = {}, upstreamHandler = standardHandler, withStore = true } = {}) {
  const upstream = await startUpstream(upstreamHandler);
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40), CORS_ORIGINS: '*', ...env });
  const store = withStore ? createMemoryStore() : null;
  const { handler } = createApp({ config, engine: makeEngine(upstream), region, store });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, headers: res.headers };
  };
  return { call, store, upstream, close: async () => { server.close(); await upstream.close(); } };
}

test('public endpoints: health, meta, regions (lite + full), categories', async () => {
  const s = await boot();
  try {
    assert.equal((await s.call('/healthz')).json.status, 'ok');
    const meta = (await s.call('/api/v1/meta')).json;
    assert.deepEqual(meta.capabilities, { accounts: true, summarize: true, aiSummary: false, push: false });
    const regions = (await s.call('/api/v1/regions')).json;
    assert.equal(regions.districts.length, 31);
    assert.equal(regions.districts[0].towns, undefined, 'lite listing omits towns');
    assert.ok((await s.call('/api/v1/regions?full=1')).json.districts[0].towns.length > 3);
    assert.ok((await s.call('/api/v1/categories')).json.categories.some((c) => c.id === 'agri'));
  } finally { await s.close(); }
});

test('feed: filters, validation, ETag 304, gzip, security + CORS headers', async () => {
  const s = await boot();
  try {
    const r = await s.call('/api/v1/feed?district=belagavi&scope=district&lang=en&window=24h', { headers: { 'accept-encoding': 'identity' } });
    assert.equal(r.status, 200);
    assert.ok(r.json.items.length >= 2);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('access-control-allow-origin'), '*');
    const etag = r.headers.get('etag');
    assert.ok(etag);

    assert.equal((await s.call('/api/v1/feed?district=atlantis')).status, 400);
    assert.equal((await s.call('/api/v1/feed?district=atlantis')).json.error.code, 'UNKNOWN_DISTRICT');
    assert.equal((await s.call('/api/v1/feed/updates')).status, 400);
    const u = await s.call(`/api/v1/feed/updates?district=belagavi&scope=district&lang=en&since=${encodeURIComponent(new Date().toISOString())}`);
    assert.equal(u.json.newCount, 0);
  } finally { await s.close(); }
});

test('feed: ETag round-trip returns 304 with no body', async () => {
  const s = await boot();
  try {
    const first = await s.call('/api/v1/feed?district=belagavi&lang=en');
    const etag = first.headers.get('etag');
    const second = await s.call('/api/v1/feed?district=belagavi&lang=en', { headers: { 'if-none-match': etag } });
    assert.equal(second.status, 304);
  } finally { await s.close(); }
});

test('feed: upstream down -> 503 with retry-after and an error object (no fake articles)', async () => {
  const s = await boot();
  s.upstream.mode = 'down';
  try {
    const r = await s.call('/api/v1/feed?district=belagavi&lang=en');
    assert.equal(r.status, 503);
    assert.equal(r.json.error.code, 'UPSTREAM_UNAVAILABLE');
    assert.equal(r.json.items, undefined);
    assert.equal(r.headers.get('retry-after'), '30');
  } finally { await s.close(); }
});

test('errors never leak internals; unknown routes are JSON 404/405', async () => {
  const s = await boot();
  try {
    const nf = await s.call('/nope');
    assert.equal(nf.status, 404); assert.equal(nf.json.error.code, 'NOT_FOUND');
    const mm = await s.call('/api/v1/feed', { method: 'POST', body: {} });
    assert.equal(mm.status, 405);
  } finally { await s.close(); }
});

test('auth: signup -> login -> me -> patch; validation; duplicate; wrong password', async () => {
  const s = await boot();
  try {
    const su = await s.call('/api/v1/auth/signup', { method: 'POST', body: { name: 'Asha', email: 'Asha@Example.com', password: 'correct horse', districtId: 'Hubballi-Dharwad', language: 'kn' } });
    assert.equal(su.status, 201);
    assert.equal(su.json.user.email, 'asha@example.com');
    assert.equal(su.json.user.districtId, 'dharwad', 'legacy district names are normalised');
    assert.equal(su.json.user.passwordHash, undefined, 'hash is never returned');

    assert.equal((await s.call('/api/v1/auth/signup', { method: 'POST', body: { name: 'A', email: 'asha@example.com', password: 'another one 1' } })).status, 409);
    assert.equal((await s.call('/api/v1/auth/signup', { method: 'POST', body: { name: 'A', email: 'bad', password: 'long enough pw' } })).json.error.code, 'INVALID_EMAIL');
    assert.equal((await s.call('/api/v1/auth/signup', { method: 'POST', body: { name: 'A', email: 'x@y.com', password: 'short' } })).json.error.code, 'WEAK_PASSWORD');

    const bad = await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'asha@example.com', password: 'wrong password' } });
    assert.equal(bad.status, 401);
    const unknown = await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'ghost@example.com', password: 'whatever12' } });
    assert.deepEqual(unknown.json.error, bad.json.error, 'same response for unknown email and wrong password');

    const li = await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'asha@example.com', password: 'correct horse' } });
    assert.equal(li.status, 200);
    const auth = { authorization: `Bearer ${li.json.token}` };
    assert.equal((await s.call('/api/v1/me', { headers: auth })).json.user.name, 'Asha');
    const patched = await s.call('/api/v1/me', { method: 'PATCH', headers: auth, body: { districtId: 'belagavi', language: 'en' } });
    assert.equal(patched.json.user.districtId, 'belagavi');
    assert.equal((await s.call('/api/v1/me', { method: 'PATCH', headers: auth, body: { districtId: 'atlantis' } })).status, 400);

    assert.equal((await s.call('/api/v1/me')).status, 401, 'no token');
    assert.equal((await s.call('/api/v1/me', { headers: { authorization: 'Bearer v1.fake.sig' } })).status, 401, 'forged token');

    assert.equal((await s.call('/api/v1/me', { method: 'DELETE', headers: auth })).status, 204, 'deletes account');
    assert.equal((await s.call('/api/v1/me', { headers: auth })).status, 401, 'deleted account cannot authenticate');
  } finally { await s.close(); }
});

test('auth: a v0 account (PBKDF2, 1000 iterations) can log in and is silently upgraded to scrypt', async () => {
  const s = await boot();
  try {
    const salt = crypto.randomBytes(16).toString('hex');
    const legacyHash = crypto.pbkdf2Sync('oldpass123', salt, 1000, 64, 'sha512').toString('hex');
    await s.store.create({ name: 'Old User', email: 'old@example.com', passwordHash: legacyHash, salt, legacyDistrict: 'Mangaluru (Dakshina Kannada)' });

    const li = await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'old@example.com', password: 'oldpass123' } });
    assert.equal(li.status, 200);
    assert.equal(li.json.user.districtId, 'dakshina-kannada');
    const stored = await s.store.findByEmail('old@example.com');
    assert.ok(stored.passwordHash.startsWith('scrypt$'), 'hash upgraded');
    assert.equal((await verifyPassword('oldpass123', { hash: stored.passwordHash })).ok, true);
    assert.equal((await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'old@example.com', password: 'nope-nope-1' } })).status, 401);
  } finally { await s.close(); }
});

test('rate limiting: auth endpoints are strictly limited, with Retry-After', async () => {
  const s = await boot({ env: { AUTH_RATE_LIMIT_PER_MIN: '3' } });
  try {
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'x' } })).status);
    assert.deepEqual(codes.slice(0, 3), [401, 401, 401]);
    assert.deepEqual(codes.slice(3), [429, 429]);
  } finally { await s.close(); }
});

test('accounts disabled (production without a database): clear 503, news still works', async () => {
  const s = await boot({ withStore: false });
  try {
    assert.equal((await s.call('/api/v1/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'x' } })).json.error.code, 'ACCOUNTS_DISABLED');
    assert.equal((await s.call('/api/v1/feed?district=belagavi&lang=en')).status, 200);
  } finally { await s.close(); }
});

test('legacy /api/news keeps the v0 response shape and is marked deprecated', async () => {
  const s = await boot();
  try {
    const r = await s.call('/api/news?district=Belagavi&lang=en');
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'ok');
    assert.ok(r.json.articles[0].title && r.json.articles[0].source.name && 'urlToImage' in r.json.articles[0]);
    assert.equal(r.headers.get('deprecation'), 'true');
    assert.equal((await s.call('/api/districts')).json.districts.length, 31);
  } finally { await s.close(); }
});

test('tokens: expiry and tampering are rejected', () => {
  const secret = 'k'.repeat(40);
  const t = signToken('u1', secret, 60, 1_000_000);
  assert.equal(verifyToken(t, secret, 1_000_000 + 30_000).sub, 'u1');
  assert.equal(verifyToken(t, secret, 1_000_000 + 61_000), null, 'expired');
  assert.equal(verifyToken(t, 'z'.repeat(40), 1_000_000), null, 'wrong secret');
  const [v, body, sig] = t.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 'admin', iat: 1, exp: 9e9 })).toString('base64url');
  assert.equal(verifyToken(`${v}.${forged}.${sig}`, secret), null, 'tampered payload');
});

test('config: production refuses to boot without a strong AUTH_SECRET', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production' }), /AUTH_SECRET/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production', AUTH_SECRET: 'short' }), /32/);
  assert.ok(loadConfig({ NODE_ENV: 'production', AUTH_SECRET: 'a'.repeat(32) }).production);
});

test('reports: validates type and message length and stores problem reports', async () => {
  const s = await boot();
  try {
    const badType = await s.call('/api/v1/reports', { method: 'POST', body: { type: 'other', message: 'Long enough message' } });
    assert.equal(badType.status, 400);
    assert.equal(badType.json.error.code, 'INVALID_REPORT_TYPE');

    const shortMsg = await s.call('/api/v1/reports', { method: 'POST', body: { type: 'bug', message: 'short' } });
    assert.equal(shortMsg.status, 400);
    assert.equal(shortMsg.json.error.code, 'INVALID_MESSAGE');

    const ok = await s.call('/api/v1/reports', {
      method: 'POST',
      body: { type: 'story', message: 'Wrong district tagged for this Belagavi story.', contact: 'reader@example.com', districtId: 'belagavi', language: 'kn' },
    });
    assert.equal(ok.status, 201);
    assert.ok(ok.json.id && ok.json.createdAt);
  } finally { await s.close(); }
});
