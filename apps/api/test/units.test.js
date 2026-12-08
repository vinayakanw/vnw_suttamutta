import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, parseDate } from '../src/lib/xml.js';
import { htmlToText, clip, tokens, detectLang } from '../src/lib/text.js';
import { SwrCache } from '../src/lib/cache.js';
import { clusterItems } from '../src/lib/cluster.js';
import { classify } from '../src/news/classify.js';
import { region } from './helpers.js';

test('region data: 31 districts in 4 divisions, unique ids, Bengaluru South present', () => {
  assert.equal(region.districts.length, 31);
  assert.equal(new Set(region.districts.map((d) => d.id)).size, 31);
  assert.equal(region.divisions.length, 4);
  for (const d of region.districts) {
    assert.ok(region.divisions.some((v) => v.id === d.division), `${d.id} has a valid division`);
    assert.ok(d.nameKn && d.towns.length >= 4, `${d.id} has Kannada name and towns`);
  }
  assert.equal(region.findDistrict('Ramanagara').id, 'bengaluru-south');
});

test('geo: legacy district names from v0 resolve to current ids', () => {
  assert.equal(region.findDistrict('Hubballi-Dharwad').id, 'dharwad');
  assert.equal(region.findDistrict('Mangaluru (Dakshina Kannada)').id, 'dakshina-kannada');
  assert.equal(region.findDistrict('Bengaluru').id, 'bengaluru-urban');
  assert.equal(region.findDistrict('ಬೆಳಗಾವಿ').id, 'belagavi');
  assert.equal(region.findDistrict('Atlantis'), null);
});

test('geo: ambiguity and overlap are handled', () => {
  const ids = (s) => region.tagGeo(s).districtIds;
  assert.deepEqual(ids('Hassan Nasrallah killed in strike'), []);
  assert.deepEqual(ids('Belur Math celebrates festival in West Bengal'), []);
  assert.deepEqual(ids('Hassan: farmers protest in Karnataka'), ['hassan']);
  assert.deepEqual(ids('Bengaluru metro Purple Line delayed'), ['bengaluru-urban'], 'Rural must not co-tag');
  assert.deepEqual(ids('Bengaluru Rural: Hoskote road widening'), ['bengaluru-rural']);
  assert.deepEqual(ids('ಬೆಳಗಾವಿಯಲ್ಲಿ ಮಳೆ'), ['belagavi'], 'Kannada case suffix');
  assert.deepEqual(ids('Belagavi and Dharwad officials meet').sort(), ['belagavi', 'dharwad']);
  assert.deepEqual(ids('Belagavian cuisine festival'), [], 'word boundary: Belagavian is not Belagavi');
});

test('xml: IST dates, CDATA, entities, images, malformed items', () => {
  assert.equal(parseDate('Wed, 18 Nov 2026 12:00:00 IST'), '2026-11-18T06:30:00.000Z');
  assert.equal(parseDate('garbage'), null);
  const items = parseFeed(`<rss><channel>
    <item><title><![CDATA[A &amp; B: ಮಳೆ]]></title><link>https://x.example/1</link><pubDate>Wed, 18 Nov 2026 06:30:00 GMT</pubDate>
      <description><![CDATA[<p>Hello <b>world</b></p><img src="//cdn.example/a.jpg">]]></description></item>
    <item><title>No link</title></item>
    <item><title>Atom-ish</title><link href="javascript:alert(1)"/></item>
  </channel></rss>`);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'A & B: ಮಳೆ');
  assert.equal(items[0].description, 'Hello world');
  assert.equal(items[0].image, 'https://cdn.example/a.jpg');
});

test('text helpers', () => {
  assert.equal(htmlToText('a&amp;lt;b'), 'a&lt;b', 'decodes once, no double-decoding');
  assert.equal(clip('short'), 'short');
  assert.ok(clip('word '.repeat(100), 100).endsWith('…'));
  assert.ok(tokens('ಬೆಳಗಾವಿ ಮಳೆ').has('ಬೆಳಗಾವಿ'), 'Kannada combining marks survive tokenising');
  assert.equal(detectLang('ಬೆಳಗಾವಿ ಮಳೆ'), 'kn');
});

test('classify: english + kannada, falls back to general', () => {
  assert.equal(classify('Heavy rain, flood alert issued by IMD'), 'weather');
  assert.equal(classify('Farmers demand MSP for sugarcane'), 'agri');
  assert.equal(classify('Police arrest two for theft'), 'crime');
  assert.equal(classify('ಕ್ರಿಕೆಟ್ ಪಂದ್ಯದಲ್ಲಿ ಕೊಹ್ಲಿ ಶತಕ'), 'sports');
  assert.equal(classify('Local mayor meets residents'), 'general');
});

test('cluster: merges same story, keeps different stories apart', () => {
  const mk = (id, title, min) => ({ id, title, publishedAt: new Date(Date.now() - min * 60000).toISOString(), source: { name: 'x' } });
  const groups = clusterItems([
    mk('1', 'Heavy rain disrupts traffic on Belagavi Pune highway', 5),
    mk('2', 'Belagavi: heavy rain disrupts traffic on Pune highway', 9),
    mk('3', 'Karnataka cabinet approves school scholarship scheme', 7),
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups.find((g) => g.length === 2).length, 2);
});

test('cluster: different stories with a similar sentence shape are NOT merged', () => {
  const mk = (id, title, min) => ({ id, title, publishedAt: new Date(Date.now() - min * 60000).toISOString(), source: { name: 'x' } });
  const groups = clusterItems([
    mk('1', 'Police arrest two for theft in Belagavi city', 5),
    mk('2', 'Police arrest two for robbery in Gokak town', 6),
    mk('3', 'Heavy rain lashes Belagavi, schools shut on Monday', 7),
    mk('4', 'Heavy rain lashes Mysuru, schools shut on Monday', 8),
    mk('7', 'Heavy rain lashes Belagavi, schools shut on Monday', 9),
    mk('5', 'Karnataka cabinet clears new irrigation scheme for farmers', 9),
    mk('6', 'Cabinet clears irrigation scheme for Karnataka farmers', 9),
  ], { placesOf: (it) => region.tagGeo(it.title).districtIds });
  const byId = (id) => groups.find((g) => g.some((x) => x.id === id));
  assert.notEqual(byId('1'), byId('2'), 'different crimes in different towns stay separate');
  assert.notEqual(byId('3'), byId('4'), 'same weather headline for different districts stays separate');
  assert.equal(byId('3'), byId('7'), 'the same headline about the SAME district (another outlet) is merged');
  assert.equal(byId('5'), byId('6'), 'the same decision reported twice IS merged');
});

test('cache: fresh -> stale (background refresh) -> miss -> stale-error', async () => {
  let t = 0, calls = 0, fail = false;
  const c = new SwrCache({ ttlMs: 100, staleMs: 1000, hardMaxMs: 10_000, now: () => t });
  const loader = async () => { calls++; if (fail) throw new Error('down'); return calls; };

  assert.equal((await c.get('k', loader)).state, 'miss');
  t = 50;  assert.equal((await c.get('k', loader)).state, 'fresh');
  t = 500; const s = await c.get('k', loader);
  assert.equal(s.state, 'stale'); assert.equal(s.value, 1, 'served old value instantly');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(c.peek('k').value, 2, 'refreshed in the background');

  fail = true; t = 5000;
  const e = await c.get('k', loader);
  assert.equal(e.state, 'stale-error'); assert.equal(e.value, 2);
  t = 20_000; await assert.rejects(() => c.get('k', loader), /down/, 'beyond hardMax we do not serve ancient data');
});

test('cache: concurrent identical requests share one load', async () => {
  let calls = 0;
  const c = new SwrCache();
  const loader = () => new Promise((r) => setTimeout(() => r(++calls), 20));
  await Promise.all([c.get('k', loader), c.get('k', loader), c.get('k', loader)]);
  assert.equal(calls, 1);
});

test('video: extracts publisher-supplied files and YouTube links; rejects unsafe or unplayable ones', () => {
  const item = (inner) => parseFeed(`<rss><channel><item><title>A headline long enough to count</title><link>https://pub.test/a</link><pubDate>Wed, 18 Nov 2026 06:30:00 GMT</pubDate>${inner}</item></channel></rss>`)[0];
  assert.deepEqual(item('<media:content url="https://cdn.pub.test/clip.mp4" type="video/mp4" medium="video"/>').video, { type: 'file', url: 'https://cdn.pub.test/clip.mp4' });
  assert.deepEqual(item('<enclosure url="https://cdn.pub.test/a.webm?x=1" type="video/webm" length="1"/>').video, { type: 'file', url: 'https://cdn.pub.test/a.webm?x=1' });
  assert.deepEqual(item('<description><![CDATA[<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>]]></description>').video, { type: 'youtube', id: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  assert.equal(item('<media:content url="http://insecure.test/clip.mp4" type="video/mp4"/>').video, null, 'http (non-TLS) is rejected');
  assert.equal(item('<media:content url="https://cdn.pub.test/live.m3u8" type="application/x-mpegURL"/>').video, null, 'HLS is skipped (Android WebView cannot play it)');
  assert.equal(item('<media:content url="https://cdn.pub.test/photo.jpg" type="image/jpeg"/>').video, null, 'images are not videos');
  assert.equal(item('<media:content url="javascript:alert(1)" type="video/mp4"/>').video, null);
  assert.equal(item('').video, null, 'no video information means null: nothing is invented');
});
