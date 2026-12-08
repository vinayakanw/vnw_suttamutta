#!/usr/bin/env node
// Live check of every configured source. Run on a machine with internet:  npm run verify:sources
// Prints OK/FAIL per feed with item counts and the newest item's age, so dead feeds are easy to spot.
import { createFetcher, mapLimit } from '../apps/api/src/lib/http.js';
import { parseFeed } from '../apps/api/src/lib/xml.js';
import { DIRECT_FEEDS, GOOGLE_TOPICS, googleSearchUrl, googleTopicUrl } from '../apps/api/src/news/sources.js';

const base = process.env.GOOGLE_NEWS_BASE || 'https://news.google.com';
const fetcher = createFetcher({ userAgent: 'Suttamutta-verify/1.0', timeoutMs: 12000 });
const targets = [
  ...DIRECT_FEEDS.map((f) => ({ id: f.id, url: f.url, note: f.provenance })),
  { id: 'gnews-search-en', url: googleSearchUrl(base, '"Belagavi" when:1d', 'en'), note: 'district query (en)' },
  { id: 'gnews-search-kn', url: googleSearchUrl(base, '"ಬೆಳಗಾವಿ" when:1d', 'kn'), note: 'district query (kn)' },
  ...GOOGLE_TOPICS.slice(0, 2).map((t) => ({ id: `gnews-topic-${t.topic.toLowerCase()}`, url: googleTopicUrl(base, t.topic, 'en'), note: 'topic' })),
];

const results = await mapLimit(targets, 5, async (t) => {
  const t0 = Date.now();
  const { text } = await fetcher.fetchText(t.url);
  const items = parseFeed(text);
  const newest = items.map((i) => Date.parse(i.publishedAt)).filter(Boolean).sort((a, b) => b - a)[0];
  return { ...t, ms: Date.now() - t0, count: items.length, ageMin: newest ? Math.round((Date.now() - newest) / 60000) : null };
});

let bad = 0;
results.forEach((r, i) => {
  const t = targets[i];
  if (r.ok && r.value.count > 0) console.log(`OK    ${t.id.padEnd(24)} ${String(r.value.count).padStart(3)} items  newest ${r.value.ageMin ?? '?'} min ago  (${r.value.ms} ms)  [${t.note}]`);
  else { bad++; console.log(`FAIL  ${t.id.padEnd(24)} ${r.ok ? 'parsed 0 items' : r.error.message}  ${t.url}`); }
});
console.log(`\n${results.length - bad}/${results.length} sources healthy`);
process.exit(bad ? 1 : 0);
