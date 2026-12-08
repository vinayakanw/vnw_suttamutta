// Test helpers: a local HTTP server that behaves like an RSS upstream (Google News style).
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRegionFile } from '../src/news/regions.js';
import { createFetcher } from '../src/lib/http.js';
import { createEngine } from '../src/news/engine.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const regionPath = path.join(here, '../../../data/regions/karnataka.json');
export const region = loadRegionFile(regionPath);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ago = (min) => new Date(Date.now() - min * 60_000).toUTCString();

/** One Google-News-shaped <item>. */
export function gItem({ title, source, minutesAgo = 10, related = [], guid, dateOverride }) {
  const ol = [{ title, source }, ...related]
    .map((r) => `<li><a href="https://news.google.com/rss/articles/${encodeURIComponent(r.title.slice(0, 8))}" target="_blank">${esc(r.title)}</a>&nbsp;&nbsp;<font color="#6f6f6f">${esc(r.source)}</font></li>`)
    .join('');
  return `<item><title>${esc(title)} - ${esc(source)}</title><link>https://news.google.com/rss/articles/${guid || encodeURIComponent(title.slice(0, 20))}</link><guid isPermaLink="false">${guid || title}</guid><pubDate>${dateOverride ?? ago(minutesAgo)}</pubDate><description>${esc(`<ol>${ol}</ol>`)}</description><source url="https://${source.toLowerCase().replace(/\W+/g, '')}.example">${esc(source)}</source></item>`;
}
export const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items.join('')}</channel></rss>`;

export async function startUpstream(handler) {
  const state = { mode: 'ok', hits: [], handler };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    state.hits.push(url.pathname + url.search);
    if (state.mode === 'down') { res.statusCode = 500; return res.end('boom'); }
    const body = state.handler(url);
    res.setHeader('content-type', 'application/rss+xml');
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  state.base = `http://127.0.0.1:${server.address().port}`;
  state.close = () => new Promise((r) => server.close(r));
  return state;
}

export function makeEngine(upstream, { now } = {}) {
  const fetcher = createFetcher({ userAgent: 'test', timeoutMs: 2000 });
  return createEngine({
    region, fetcher, now,
    config: { googleNewsBase: upstream.base, directFeeds: false },
  });
}

/** Standard fixture: Belagavi district + state feed with a duplicate and some noise. */
export function standardHandler(url) {
  const q = url.searchParams.get('q') || '';
  const kn = url.searchParams.get('hl') === 'kn';
  if (kn) return rss([]);
  if (q.includes('"Belagavi"')) {
    return rss([
      gItem({ title: 'Heavy rain disrupts traffic on Belagavi Pune highway', source: 'The Hindu', minutesAgo: 8, related: [{ title: 'Belagavi rain: highway traffic hit', source: 'Deccan Herald' }] }),
      gItem({ title: 'Hassan Nasrallah funeral draws huge crowds', source: 'Reuters', minutesAgo: 20 }),
      gItem({ title: 'Belagavi city corporation starts pothole repair drive', source: 'Prajavani', minutesAgo: 90 }),
      gItem({ title: 'Old Belagavi story from last month', source: 'Old News', minutesAgo: 60 * 24 * 20 }),
    ]);
  }
  if (q.includes('"Gokak"')) {
    return rss([gItem({ title: 'Farmers in Gokak demand sugarcane price hike', source: 'Udayavani', minutesAgo: 30 })]);
  }
  if (q.includes('"Karnataka"')) {
    return rss([
      gItem({ title: 'Karnataka cabinet approves new school scholarship scheme', source: 'The Hindu', minutesAgo: 15 }),
      gItem({ title: 'Heavy rain disrupts traffic on Belagavi-Pune highway', source: 'Times of India', minutesAgo: 5 }),
      gItem({ title: 'Mysuru Dasara preparations begin early this year', source: 'Deccan Herald', minutesAgo: 45 }),
      gItem({ title: 'Story with a broken date stamp for testing here', source: 'Bad Feed', dateOverride: 'not a date' }),
      gItem({ title: 'Story from the far future should be rejected', source: 'Time Traveller', minutesAgo: -600 }),
    ]);
  }
  return rss([]);
}
