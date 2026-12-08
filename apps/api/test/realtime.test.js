import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startUpstream, makeEngine, gItem, rss, region } from './helpers.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createEngine } from '../src/news/engine.js';
import { createFetcher } from '../src/lib/http.js';

// REAL clock, REAL HTTP, REAL warm-up loop: how long until a story published upstream is visible to a client polling /feed/updates?
test('real-time: a story published upstream reaches a polling client within TTL + one poll', async (t) => {
  let extra = [];
  const up = await startUpstream((url) => {
    const q = url.searchParams.get('q') || '';
    if (url.searchParams.get('hl') === 'kn' || !q.includes('"Belagavi"')) return rss([]);
    return rss([gItem({ title: 'Belagavi baseline story that was already published earlier today', source: 'Old Source', minutesAgo: 40 }), ...extra]);
  });
  const TTL = 1000, POLL = 150;
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40), FEED_TTL_SEC: '1', RATE_LIMIT_PER_MIN: '100000' });
  config.poolTtlMs = TTL;
  config.googleNewsBase = up.base; config.directFeeds = false;
  const engine = createEngine({ region, fetcher: createFetcher({ userAgent: 'test', timeoutMs: 2000 }), config });
  const { handler } = createApp({ config, engine, region, store: null });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const warm = setInterval(() => engine.warm().catch(() => {}), 500); // same job index.js runs every WARM_INTERVAL_SEC
  const get = async (p) => (await fetch(base + p)).json();
  try {
    const q = 'district=belagavi&scope=district&lang=en';
    const first = await get(`/api/v1/feed?${q}`);
    assert.equal(first.items.length, 1);
    const since = first.items[0].publishedAt;

    extra = [gItem({ title: 'Belagavi breaking: new bridge opens to traffic this evening', source: 'Fresh Source', minutesAgo: 0 })];
    const t0 = Date.now();
    let seen = null;
    while (Date.now() - t0 < 6000 && !seen) {
      const u = await get(`/api/v1/feed/updates?${q}&since=${encodeURIComponent(since)}`);
      if (u.newCount > 0) seen = Date.now() - t0;
      else await new Promise((r) => setTimeout(r, POLL));
    }
    assert.ok(seen !== null, 'the new story never arrived');
    t.diagnostic(`new story visible to a polling client after ${seen} ms (cache TTL ${TTL} ms, poll every ${POLL} ms)`);
    assert.ok(seen <= TTL + 1500, `too slow: ${seen} ms`);

    const feed = await get(`/api/v1/feed?${q}`);
    assert.match(feed.items[0].title, /new bridge opens/, 'newest story is first');
    assert.equal(feed.status, 'ok');
  } finally { clearInterval(warm); server.close(); await up.close(); }
});
