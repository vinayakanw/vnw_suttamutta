import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startUpstream, makeEngine, standardHandler, gItem, rss, region } from './helpers.js';

test('district feed returns only stories that really mention the district', async () => {
  const up = await startUpstream(standardHandler);
  try {
    const engine = makeEngine(up);
    const res = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    const titles = res.items.map((i) => i.title);

    assert.equal(res.status, 'ok');
    assert.ok(titles.some((t) => t.includes('pothole repair')), 'includes district story');
    assert.ok(titles.some((t) => t.includes('Gokak')), 'includes town-level story (Gokak is in Belagavi)');
    assert.ok(!titles.some((t) => t.includes('Nasrallah')), 'rejects the person-named "Hassan" false positive');
    assert.ok(!titles.some((t) => t.includes('Old Belagavi story')), 'drops stories outside the time window');
    assert.ok(!titles.some((t) => t.includes('Dasara')), 'drops other districts\' news in strict district scope');
    for (const i of res.items) assert.ok(i.geo.districtIds.includes('belagavi'));
  } finally { await up.close(); }
});

test('the same story from several outlets becomes ONE card with cross-check sources', async () => {
  const up = await startUpstream(standardHandler);
  try {
    const engine = makeEngine(up);
    const res = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    const rain = res.items.filter((i) => /rain disrupts traffic/i.test(i.title));
    assert.equal(rain.length, 1, 'duplicates collapsed');
    const names = rain[0].coverage.sources.map((s) => s.name).sort();
    assert.deepEqual(names, ['Deccan Herald', 'Times of India']);
    assert.equal(rain[0].coverage.count, 3);
  } finally { await up.close(); }
});

test('never fabricates: bad dates and future dates are dropped, summaries are null for Google items', async () => {
  const up = await startUpstream(standardHandler);
  try {
    const engine = makeEngine(up);
    const res = await engine.query({ scope: 'state', lang: 'en' });
    const titles = res.items.map((i) => i.title);
    assert.ok(!titles.some((t) => /broken date stamp/.test(t)));
    assert.ok(!titles.some((t) => /far future/.test(t)));
    for (const i of res.items) {
      assert.equal(i.summary, null);
      assert.ok(!Number.isNaN(Date.parse(i.publishedAt)));
      assert.ok(i.url.startsWith('http'));
      assert.ok(i.source.name);
    }
  } finally { await up.close(); }
});

test('latest sort is strictly newest-first; category filter works', async () => {
  const up = await startUpstream(standardHandler);
  try {
    const engine = makeEngine(up);
    const res = await engine.query({ district: 'belagavi', scope: 'nearby', lang: 'en', sort: 'latest' });
    const times = res.items.map((i) => Date.parse(i.publishedAt));
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
    const agri = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en', category: 'agri' });
    assert.ok(agri.items.length >= 1 && agri.items.every((i) => i.category === 'agri'));
  } finally { await up.close(); }
});

test('updates(): reports new stories since a timestamp without returning payloads', async () => {
  const up = await startUpstream(standardHandler);
  try {
    const engine = makeEngine(up);
    const first = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    const oldest = first.items[first.items.length - 1].publishedAt;
    const u = await engine.updates({ district: 'belagavi', scope: 'district', lang: 'en' }, oldest);
    assert.equal(u.newCount, first.items.length - 1);
    const none = await engine.updates({ district: 'belagavi', scope: 'district', lang: 'en' }, new Date().toISOString());
    assert.equal(none.newCount, 0);
  } finally { await up.close(); }
});

test('upstream completely down on a cold start -> honest error, never fake news', async () => {
  const up = await startUpstream(standardHandler);
  up.mode = 'down';
  try {
    const engine = makeEngine(up);
    await assert.rejects(() => engine.query({ district: 'belagavi', scope: 'district', lang: 'en' }), (e) => e.code === 'UPSTREAM_UNAVAILABLE');
  } finally { await up.close(); }
});

test('upstream dies after a good fetch -> last good data is served, labelled stale', async () => {
  const up = await startUpstream(standardHandler);
  const clock = { t: Date.now() };
  try {
    const engine = makeEngine(up, { now: () => clock.t });
    const good = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    assert.equal(good.status, 'ok');

    up.mode = 'down';
    clock.t += 5 * 60_000; // past TTL, within stale window
    const stale = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    assert.equal(stale.status, 'stale');
    assert.equal(stale.items.length, good.items.length);

    clock.t += 40 * 60_000; // past stale window -> must try upstream, fail, fall back
    const veryStale = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    assert.equal(veryStale.status, 'stale');
    assert.ok(Date.parse(veryStale.fetchedAt) < clock.t - 40 * 60_000, 'fetchedAt tells the app how old the data is');
  } finally { await up.close(); }
});

test('circuit breaker: a failing source is skipped after repeated failures', async () => {
  const up = await startUpstream(standardHandler);
  up.mode = 'down';
  const clock = { t: Date.now() };
  try {
    const engine = makeEngine(up, { now: () => clock.t });
    for (let i = 0; i < 3; i++) {
      await engine.query({ scope: 'state', lang: 'en' }).catch(() => {});
      clock.t += 200_000;
    }
    const before = up.hits.length;
    await engine.query({ scope: 'state', lang: 'en' }).catch(() => {});
    assert.equal(up.hits.length, before, 'no further requests while the breaker is open');
    const h = engine.sourceHealth().find((s) => s.id.startsWith('gnews-karnataka'));
    assert.equal(h.ok, false);
    assert.ok(h.consecutiveFailures >= 3);
  } finally { await up.close(); }
});

test('partial failure keeps recent stories from a failing or skipped source while marking degraded', async () => {
  const clock = { t: Date.now() };
  let failTowns = false;
  const { createFetcher } = await import('../src/lib/http.js');
  const { createEngine } = await import('../src/news/engine.js');
  const server = http.createServer((req, res) => {
    const q = new URL(req.url, 'http://127.0.0.1').searchParams.get('q') || '';
    if (failTowns && q.includes('Gokak')) { res.statusCode = 503; return res.end('busy'); }
    res.setHeader('content-type', 'application/rss+xml; charset=utf-8');
    if (q.includes('Gokak')) {
      return res.end(rss([gItem({ title: 'Gokak dam water level rises after rainfall', source: 'Belagavi Today', minutesAgo: 2 })]));
    }
    return res.end(rss([gItem({ title: 'Belagavi road repair begins this week', source: 'Deccan Herald', minutesAgo: 2 })]));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const engine = createEngine({ region, fetcher: createFetcher({ userAgent: 'test', timeoutMs: 2000 }), config: { googleNewsBase: base, directFeeds: false, poolTtlMs: 30_000 }, now: () => clock.t });
    const first = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    assert.equal(first.status, 'ok');
    assert.ok(first.items.some((i) => i.title.includes('Gokak dam')));

    failTowns = true;
    clock.t += 21 * 60_000; // past stale window -> awaits loadPool
    const degraded = await engine.query({ district: 'belagavi', scope: 'district', lang: 'en' });
    assert.equal(degraded.status, 'degraded');
    assert.ok(degraded.items.some((i) => i.title.includes('Gokak dam')), 'retains cached items from failing source');
  } finally { await new Promise((r) => server.close(r)); }
});
