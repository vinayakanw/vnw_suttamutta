import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startUpstream, makeEngine, gItem, rss, region } from './helpers.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { clusterItems } from '../src/lib/cluster.js';
import { parseFeed } from '../src/lib/xml.js';

// Budgets are deliberately generous (CI machines are slow); they exist to catch accidental O(n^2) or per-request regressions.
const words = 'water road power market school hospital bridge rain farmers police court metro bus station festival exam price temple lake dam'.split(' ');
const uniq = (i) => `k${(i * 7919 + 13).toString(36)}`;
// distinct stories (unique words per item), plus a similar-looking one so clustering still has work to do
const headline = (i) => `${words[i % 20]} ${uniq(i)} ${uniq(i + 500)} ${words[(i * 7) % 20]} ${uniq(i + 900)} development reported`;

test('perf: parsing a 300-item feed takes milliseconds', (t) => {
  const xml = rss(Array.from({ length: 300 }, (_, i) => gItem({ title: headline(i), source: `Src${i % 9}`, minutesAgo: i })));
  const t0 = performance.now(); const n = parseFeed(xml).length; const ms = performance.now() - t0;
  t.diagnostic(`parse ${n} items (${(xml.length / 1024).toFixed(0)} KB): ${ms.toFixed(1)} ms`);
  assert.equal(n, 300); assert.ok(ms < 400, `${ms} ms`);
});

test('perf: clustering 400 stories is fast', (t) => {
  const items = Array.from({ length: 400 }, (_, i) => ({ id: String(i), title: headline(i), publishedAt: new Date(Date.now() - i * 60000).toISOString(), source: { name: 'x' } }));
  const t0 = performance.now(); const groups = clusterItems(items); const ms = performance.now() - t0;
  t.diagnostic(`cluster 400 items -> ${groups.length} groups: ${ms.toFixed(1)} ms`);
  assert.ok(ms < 1500, `${ms} ms`);
});

test('perf: cached feed responses are fast under sequential and concurrent load', async (t) => {
  const up = await startUpstream((url) => {
    const q = url.searchParams.get('q') || '';
    if (url.searchParams.get('hl') === 'kn' || !q.includes('"Belagavi"')) return rss([]);
    return rss(Array.from({ length: 150 }, (_, i) => gItem({ title: `Belagavi ${headline(i)}`, source: `Src${i % 9}`, minutesAgo: i })));
  });
  const config = loadConfig({ NODE_ENV: 'test', AUTH_SECRET: 'x'.repeat(40), RATE_LIMIT_PER_MIN: '1000000' });
  const { handler } = createApp({ config, engine: makeEngine(up), region, store: null });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/feed?district=belagavi&scope=district&lang=en&limit=30`;
  try {
    const cold0 = performance.now(); const cold = await (await fetch(url)).json(); const coldMs = performance.now() - cold0;
    assert.ok(cold.items.length >= 20);
    const N = 300, t0 = performance.now();
    for (let i = 0; i < N; i++) await (await fetch(url, { headers: { 'accept-encoding': 'gzip' } })).arrayBuffer();
    const seq = (performance.now() - t0) / N;
    const C = 50, t1 = performance.now();
    await Promise.all(Array.from({ length: C }, () => fetch(url).then((r) => r.arrayBuffer())));
    const conc = performance.now() - t1;
    t.diagnostic(`cold feed ${coldMs.toFixed(0)} ms | warm avg ${seq.toFixed(2)} ms/request over ${N} | ${C} concurrent requests done in ${conc.toFixed(0)} ms`);
    assert.ok(seq < 40, `warm average ${seq} ms`);
    assert.ok(conc < 3000, `concurrent ${conc} ms`);
  } finally { server.close(); await up.close(); }
});
