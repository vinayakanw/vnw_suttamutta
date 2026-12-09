import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startUpstream, makeEngine, standardHandler, gItem, rss, region } from './helpers.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createMemoryStore } from '../src/store/memory.js';
import { createSummarizer, extractiveSummary } from '../src/news/summarize.js';
import { createNotifier } from '../src/news/notifier.js';
import { importance, rankImportant } from '../src/news/importance.js';
import { parseFeed } from '../src/lib/xml.js';

const ARTICLE = ('The district administration announced a new drinking water scheme on Monday. ' +
  'Officials said the scheme will cover forty villages across three taluks over the next two years. ' +
  'Residents had complained about irregular supply during the summer months for a long time. ' +
  'The project will be funded jointly by the state government and the local bodies in the district. ' +
  'Engineers will survey the pipelines before work begins next month in the first phase. ' +
  'A helpline will also be set up to register complaints about leakages and shortages in the region.');

async function serve(handler) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((r) => server.close(r)), server };
}

// ---------------------------------------------------------------- summaries never break
test('extractive summary only uses real sentences from the article (no invention)', () => {
  const out = extractiveSummary(ARTICLE, 2);
  const src = ARTICLE.replace(/\s+/g, ' ');
  for (const sentence of out.split(/(?<=[.!?])\s+/).filter(Boolean)) assert.ok(src.includes(sentence.replace(/…$/, '')), `invented text: ${sentence}`);
  assert.ok(out.length < ARTICLE.length);
});

test('summarizer: AI healthy -> method "ai", labelled as AI', async () => {
  const ai = await serve((req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ summary: 'A new water scheme will cover forty villages.', model: 'test' })); });
  try {
    const s = createSummarizer({ url: ai.url });
    const r = await s.summarize(ARTICLE);
    assert.equal(r.method, 'ai'); assert.equal(r.aiGenerated, true);
  } finally { await ai.close(); }
});

test('summarizer: AI down / junk / slow all fall back to extractive and NEVER throw', async () => {
  const cases = {
    down: (req, res) => { res.statusCode = 500; res.end('boom'); },
    junk: (req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ summary: 'x' })); },
    notJson: (req, res) => { res.end('<html>oops</html>'); },
    slow: () => { /* never answers */ },
  };
  for (const [name, handler] of Object.entries(cases)) {
    const ai = await serve(handler);
    try {
      const s = createSummarizer({ url: ai.url, timeoutMs: 300, retries: 0 });
      const r = await s.summarize(ARTICLE);
      assert.equal(r.method, 'extractive', name); assert.equal(r.aiGenerated, false, name); assert.ok(r.summary.length > 20, name);
    } finally { ai.server.closeAllConnections?.(); await ai.close(); }
  }
});

test('summarizer: circuit breaker stops hammering a dead AI service, then recovers', async () => {
  let calls = 0, healthy = false;
  const ai = await serve((req, res) => { calls++; if (!healthy) { res.statusCode = 503; return res.end(); } res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ summary: 'Water scheme to cover forty villages across three taluks.' })); });
  let t = 1_000_000;
  try {
    const s = createSummarizer({ url: ai.url, retries: 0, now: () => t, breaker: { threshold: 3, openMs: 60_000 } });
    for (let i = 0; i < 3; i++) await s.summarize(ARTICLE);
    const before = calls;
    for (let i = 0; i < 5; i++) assert.equal((await s.summarize(ARTICLE)).method, 'extractive');
    assert.equal(calls, before, 'no AI calls while the breaker is open');
    healthy = true; t += 61_000;
    assert.equal((await s.summarize(ARTICLE)).method, 'ai', 'recovers after the cool-down');
  } finally { await ai.close(); }
});

test('POST /api/v1/summarize always answers 200 for valid input, even with no AI configured', async () => {
  const up = await startUpstream(standardHandler);
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40), SUMMARIZER_URL: 'http://127.0.0.1:1' }); // unreachable on purpose
  const { handler } = createApp({ config, engine: makeEngine(up), region, store: createMemoryStore() });
  const srv = await serve(handler);
  try {
    const r = await fetch(`${srv.url}/api/v1/summarize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: ARTICLE }) });
    const j = await r.json();
    assert.equal(r.status, 200); assert.equal(j.method, 'extractive');
    const short = await fetch(`${srv.url}/api/v1/summarize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'too short' }) });
    assert.equal(short.status, 400);
  } finally { await srv.close(); await up.close(); }
});

// ---------------------------------------------------------------- fuzzing: nothing may produce a 5xx or throw
test('feed parser never throws on hostile or random input', () => {
  const junk = ['', '<', '<item>', '<item><title></title></item>', '<rss><item><title>x</title><link>javascript:1</link></item></rss>', '\u0000\u0001', '<![CDATA[', 'A'.repeat(200000), '<item><pubDate>' + 'x'.repeat(1000) + '</pubDate></item>'];
  for (let i = 0; i < 400; i++) junk.push(Array.from({ length: 1 + (i % 60) }, () => String.fromCharCode(Math.floor(Math.random() * 1200))).join(''));
  for (const j of junk) assert.doesNotThrow(() => parseFeed(j));
});

test('API never returns 5xx for weird query strings or bodies', async () => {
  const up = await startUpstream(standardHandler);
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40), RATE_LIMIT_PER_MIN: '100000', AUTH_RATE_LIMIT_PER_MIN: '100000' });
  const { handler } = createApp({ config, engine: makeEngine(up), region, store: createMemoryStore(), notifier: createNotifier({ engine: makeEngine(up), region }) });
  const srv = await serve(handler);
  const weird = ['limit=-5', 'limit=99999999', 'offset=abc', 'scope=%00', 'lang=zz', 'sort=;drop', 'window=-1', 'window=9999999h', 'q=' + 'a'.repeat(5000), 'district=%E0%A4%A', 'sources=,,,', 'category=__proto__', 'since=%00'];
  try {
    for (const path of ['/api/v1/feed', '/api/v1/feed/updates', '/api/v1/trending']) for (const q of weird) {
      const r = await fetch(`${srv.url}${path}?${q}`); await r.text();
      assert.ok(r.status < 500 || r.status === 503, `${path}?${q} -> ${r.status}`);
    }
    for (const body of ['{"token":', 'null', '[]', '"str"', '{"token":{"$ne":1}}', '\u0000']) {
      for (const [m, p] of [['PUT', '/api/v1/devices'], ['POST', '/api/v1/auth/login'], ['PATCH', '/api/v1/me'], ['POST', '/api/v1/summarize']]) {
        const r = await fetch(srv.url + p, { method: m, headers: { 'content-type': 'application/json' }, body }); await r.text();
        assert.ok(r.status >= 400 && r.status < 500 || r.status === 501, `${m} ${p} ${body} -> ${r.status}`);
      }
    }
    const big = await fetch(`${srv.url}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'a'.repeat(100_000) }) });
    assert.equal(big.status, 413);
    assert.equal((await fetch(`${srv.url}/api/v1/stories/%00`)).status, 404);
  } finally { await srv.close(); await up.close(); }
});

// ---------------------------------------------------------------- trending + story lookup
test('trending ranks widely reported / local / fresh stories first, with reasons; stories/:id resolves them', async () => {
  const up = await startUpstream((url) => {
    const q = url.searchParams.get('q') || '';
    if (url.searchParams.get('hl') === 'kn') return rss([]);
    if (q.includes('"Belagavi"')) return rss([
      gItem({ title: 'Orange alert for Belagavi as heavy rain continues across district', source: 'Alpha', minutesAgo: 20, related: [{ title: 'Belagavi orange alert: what to know', source: 'Beta' }, { title: 'Rain: orange alert in Belagavi', source: 'Gamma' }] }),
      gItem({ title: 'Belagavi library extends opening hours for students', source: 'Delta', minutesAgo: 10 }),
      gItem({ title: 'Belagavi old bridge repair completed after long delay', source: 'Epsilon', minutesAgo: 60 * 22 }),
    ]);
    return rss([]);
  });
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40) });
  const { handler } = createApp({ config, engine: makeEngine(up), region, store: null });
  const srv = await serve(handler);
  try {
    const r = await (await fetch(`${srv.url}/api/v1/trending?district=belagavi&lang=en&scope=district`)).json();
    assert.match(r.items[0].story.title, /Orange alert/);
    assert.ok(r.items[0].reasons.includes('outlets') && r.items[0].reasons.includes('local'));
    assert.ok(r.items[0].score > r.items[1].score);
    const one = await fetch(`${srv.url}/api/v1/stories/${r.items[0].story.id}`);
    assert.equal(one.status, 200);
    assert.equal((await one.json()).story.id, r.items[0].story.id);
    assert.equal((await fetch(`${srv.url}/api/v1/stories/does-not-exist`)).status, 404);
  } finally { await srv.close(); await up.close(); }
});

test('importance matches the documented formula', () => {
  const mk = (over) => ({ id: 'x', publishedAt: new Date().toISOString(), category: 'general', title: 'Some headline here', geo: { level: 'district', districtIds: ['belagavi'] }, coverage: { count: 1 }, ...over });
  const now = Date.now();
  assert.ok(importance(mk({ coverage: { count: 5 } }), now, 'belagavi').score > importance(mk({}), now, 'belagavi').score);
  assert.deepEqual(importance(mk({ coverage: { count: 4 } }), now, 'belagavi').reasons, ['outlets', 'local', 'fresh']);
  assert.equal(rankImportant([mk({ id: 'old', publishedAt: new Date(now - 30 * 3_600_000).toISOString() })], { now }).length, 0);
});

// ---------------------------------------------------------------- push notifications, end to end
test('notifier: seeds first, then sends ONE matching push; respects topics, important-only, quiet hours, dedupe, dead tokens, hourly cap', async () => {
  let extra = [];
  const up = await startUpstream((url) => {
    const q = url.searchParams.get('q') || '';
    if (url.searchParams.get('hl') === 'kn' || !q.includes('"Belagavi"')) return rss([]);
    return rss([gItem({ title: 'Belagavi corporation announces ward-wise water supply timetable', source: 'Old Source', minutesAgo: 50 }), ...extra]);
  });
  const sent = [];
  let dead = null;
  const push = await serve(async (req, res) => {
    let b = ''; for await (const c of req) b += c;
    const msgs = JSON.parse(b); sent.push(...msgs);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ data: msgs.map((m) => (m.to === dead ? { status: 'error', details: { error: 'DeviceNotRegistered' } } : { status: 'ok' })) }));
  });
  const clock = { t: Date.now() };
  try {
    const engine = makeEngine(up, { now: () => clock.t });
    const n = createNotifier({ engine, region, pushUrl: push.url, now: () => clock.t, maxPerHour: 2 });
    const T = (c) => `ExponentPushToken[${c.repeat(12)}]`;
    n.register({ token: T('a'), districtId: 'belagavi', language: 'en', prefs: {} });                                   // wants everything
    n.register({ token: T('b'), districtId: 'belagavi', language: 'en', prefs: { categories: ['sports'] } });           // wrong topic
    n.register({ token: T('c'), districtId: 'belagavi', language: 'en', prefs: { breakingOnly: true } });               // important only
    n.register({ token: T('d'), districtId: 'belagavi', language: 'kn', prefs: { quietHours: true, tzOffsetMin: Math.round(((23 - new Date(clock.t).getUTCHours() + 24) % 24) * 60) } }); // it is 23:00 for this device

    assert.deepEqual(await n.tick(), { sent: 0, removed: 0 }, 'first tick only seeds existing stories');
    assert.equal(sent.length, 0);

    extra = [gItem({ title: 'Belagavi bus stand to get covered waiting area from next week', source: 'Fresh Source', minutesAgo: 1 })];
    clock.t += 120_000; // expire the engine cache
    const r = await n.tick();
    assert.equal(r.sent, 1);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, T('a'));
    assert.match(sent[0].title, /New in Belagavi/);
    assert.match(sent[0].body, /bus stand/);
    assert.equal(sent[0].data.story.url.startsWith('https://'), true);
    assert.ok(sent[0].data.storyId && sent[0].data.story.title && sent[0].data.story.publishedAt, 'payload carries enough to open the story offline');

    clock.t += 120_000;
    assert.equal((await n.tick()).sent, 0, 'the same story is never pushed twice');

    // important story -> device c (important-only) qualifies too; device a already got its quota check
    extra = [...extra, gItem({ title: 'Belagavi flood alert issued as river crosses danger mark overnight', source: 'Alpha', minutesAgo: 1, related: [{ title: 'River crosses danger mark in Belagavi', source: 'Beta' }, { title: 'Belagavi flood alert as river rises', source: 'Gamma' }] })];
    clock.t += 120_000;
    dead = T('c');
    const r2 = await n.tick();
    assert.equal(r2.sent, 1, 'device a delivered; device c reported dead');
    assert.deepEqual(sent.slice(-2).map((m) => m.to).sort(), [T('a'), T('c')].sort());
    assert.match(sent.slice(-2).find((m) => m.to === T('a')).body, /flood alert/);
    assert.equal(r2.removed, 1, 'a token the push service reports dead is dropped');
    assert.equal(n.size(), 3);
    assert.ok(!sent.some((m) => m.to === T('b')), 'topic filter respected');
    assert.ok(!sent.some((m) => m.to === T('d')), 'quiet hours respected in the device timezone');
  } finally { await push.close(); await up.close(); }
});

test('devices API validates tokens, districts and topics; capability flag reflects the notifier', async () => {
  const up = await startUpstream(standardHandler);
  const engine = makeEngine(up);
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40) });
  const notifier = createNotifier({ engine, region });
  const { handler } = createApp({ config, engine, region, store: null, notifier });
  const srv = await serve(handler);
  const put = (body) => fetch(`${srv.url}/api/v1/devices`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    assert.equal((await (await fetch(`${srv.url}/api/v1/meta`)).json()).capabilities.push, true);
    const good = { token: 'ExponentPushToken[abcdefghij1234567890]', districtId: 'Hubballi-Dharwad', language: 'kn', prefs: { categories: ['weather'], breakingOnly: true, quietHours: true, tzOffsetMin: 330 } };
    assert.equal((await put(good)).status, 204);
    assert.equal(notifier._devices.get(good.token).districtId, 'dharwad', 'legacy names resolve');
    assert.equal((await put({ ...good, token: 'not-a-token' })).status, 400);
    assert.equal((await put({ ...good, districtId: 'atlantis' })).status, 400);
    assert.equal((await put({ ...good, prefs: { categories: ['nonsense'] } })).status, 400);
    assert.equal((await put({ ...good, prefs: { tzOffsetMin: 99999 } })).status, 400);
    const del = await fetch(`${srv.url}/api/v1/devices`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: good.token }) });
    assert.equal(del.status, 204); assert.equal(notifier.size(), 0);
  } finally { await srv.close(); await up.close(); }
});

test('notifier persists device registrations to store and restores them on hydrate', async () => {
  const up = await startUpstream(standardHandler);
  const engine = makeEngine(up);
  const store = createMemoryStore();
  try {
    const n1 = createNotifier({ engine, region, store });
    const tok = 'ExponentPushToken[persist1234567890]';
    n1.register({ token: tok, districtId: 'kalaburagi', language: 'kn', prefs: { breakingOnly: true } });
    await new Promise((r) => setTimeout(r, 10));
    const n2 = createNotifier({ engine, region, store });
    await n2.hydrate();
    assert.equal(n2.size(), 1);
    assert.equal(n2._devices.get(tok).districtId, 'kalaburagi');
    n2.unregister(tok);
    await new Promise((r) => setTimeout(r, 10));
    const n3 = createNotifier({ engine, region, store });
    await n3.hydrate();
    assert.equal(n3.size(), 0);
  } finally { await up.close(); }
});
