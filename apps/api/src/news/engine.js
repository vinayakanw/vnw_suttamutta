// The news engine: fetch -> normalise -> classify -> geo-tag -> cluster -> filter -> rank.
//
// Honesty guarantees (docs/accuracy-policy.md):
//   * Nothing is ever fabricated: no placeholder articles, no invented timestamps, no invented summaries.
//   * Every story carries its publisher, the publisher's own timestamp, and a link to the original.
//   * When upstreams fail we serve the last good data labelled with its age (state: stale), or an error.
import crypto from 'node:crypto';
import { parseFeed } from '../lib/xml.js';
import { clip, detectLang, slug, normalizeTitle } from '../lib/text.js';
import { mapLimit } from '../lib/http.js';
import { SwrCache } from '../lib/cache.js';
import { clusterItems } from '../lib/cluster.js';
import { classify, CATEGORY_IDS } from './classify.js';
import { sourcesFor } from './sources.js';

const POOL_TTL = { district: 90_000, state: 90_000, india: 180_000 }; // freshness of each pool (avoids Google News 429s); override with FEED_TTL_SEC
const BREAKER = { threshold: 3, baseMs: 5 * 60_000, maxMs: 30 * 60_000 };
const MAX_AGE_HOURS = 24 * 7;

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);

function canonicalUrl(u) {
  try {
    const url = new URL(u);
    for (const k of [...url.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/i.test(k)) url.searchParams.delete(k);
    url.hash = '';
    return url.toString();
  } catch { return u; }
}

export function createEngine({ region, fetcher, config, now = () => Date.now(), log = () => {} }) {
  const ttlFor = (kind) => config.poolTtlMs ?? POOL_TTL[kind];
  const poolCache = new SwrCache({ ttlMs: 90_000, staleMs: 20 * 60_000, hardMaxMs: 24 * 3_600_000, max: 300, now });
  const health = new Map();
  const sourceItems = new Map();
  const loaders = new Map();
  const composeMemo = new Map();

  // ---------- source health & circuit breaker ----------
  function h(src) {
    if (!health.has(src.id)) {
      health.set(src.id, { id: src.id, name: src.name, kind: src.kind, lang: src.lang, ok: null, lastOkAt: null, lastErrorAt: null, lastError: null, consecutiveFailures: 0, nextTryAt: 0, lastItems: 0, lastLatencyMs: null, provenance: src.provenance || null, url: src.kind === 'direct' ? src.url : undefined });
    }
    return health.get(src.id);
  }

  async function fetchSource(src) {
    const st = h(src);
    if (st.nextTryAt > now()) return { items: [], skipped: true };
    const t0 = now();
    try {
      const { text } = await fetcher.fetchText(src.url);
      const entries = parseFeed(text);
      st.ok = true; st.lastOkAt = new Date(now()).toISOString(); st.consecutiveFailures = 0; st.nextTryAt = 0;
      st.lastItems = entries.length; st.lastLatencyMs = now() - t0; st.lastError = null;
      const items = entries.map((e) => toItem(e, src)).filter(Boolean);
      sourceItems.set(src.id, { items, at: now() });
      return { items, skipped: false };
    } catch (err) {
      st.ok = false; st.lastErrorAt = new Date(now()).toISOString(); st.lastError = String(err.message || err).slice(0, 120);
      st.consecutiveFailures += 1; st.lastLatencyMs = now() - t0;
      if (err.status === 429) {
        st.nextTryAt = now() + 10 * 60_000; // back off immediately on rate-limit so we do not extend the block
      } else if (st.consecutiveFailures >= BREAKER.threshold) {
        const backoff = Math.min(BREAKER.maxMs, BREAKER.baseMs * 2 ** (st.consecutiveFailures - BREAKER.threshold));
        st.nextTryAt = now() + backoff;
      }
      log('source-failed', { id: src.id, error: st.lastError });
      throw err;
    }
  }

  // ---------- normalisation ----------
  function toItem(e, src) {
    if (!e.publishedAt) return null; // never invent a date
    const ts = Date.parse(e.publishedAt);
    if (ts > now() + 10 * 60_000) return null; // future-dated garbage
    if (now() - ts > MAX_AGE_HOURS * 3_600_000) return null;
    let title = e.title.trim();
    let sourceName = src.name;
    let sourceUrl = src.homepage || null;

    if (src.kind === 'google') {
      sourceName = e.sourceName || 'Unknown source';
      sourceUrl = e.sourceUrl || null;
      for (const sep of [' - ', ' | ']) {
        if (title.endsWith(sep + sourceName)) { title = title.slice(0, -(sep + sourceName).length).trim(); break; }
      }
    }
    if (title.length < 12) return null;

    // Google's description is only a list of headlines, never a summary. Direct feeds supply real text.
    let summary = null;
    if (src.kind === 'direct' && e.description) {
      const s = clip(e.description, 280);
      const nt = normalizeTitle(title);
      summary = normalizeTitle(s) === nt || (s.length < 40 && normalizeTitle(s).startsWith(nt)) ? null : s;
    }
    const related = src.kind === 'google'
      ? e.related.filter((r) => r.source && r.source !== sourceName).map((r) => ({ name: r.source, url: r.url, title: r.title }))
      : [];

    return {
      id: sha(src.kind === 'google' ? e.guid || e.link : canonicalUrl(e.link)),
      title, summary,
      url: e.link,
      image: e.image || null,
      video: src.kind === 'direct' ? e.video || null : null,
      publishedAt: e.publishedAt,
      source: { id: slug(sourceName), name: sourceName, url: sourceUrl },
      language: src.kind === 'google' ? src.lang : detectLang(title, src.lang),
      hint: src.category || null,
      related,
      pool: src.pool || null,
    };
  }

  // ---------- pools ----------
  async function loadPool(kind, districtId, lang) {
    const sources = sourcesFor({ kind, lang, districtId, region, googleBase: config.googleNewsBase, directEnabled: config.directFeeds });
    const results = await mapLimit(sources, 16, fetchSource);
    const ok = results.filter((r) => r.ok && !r.value.skipped);
    const failed = results.filter((r) => !r.ok).length;
    if (sources.length && ok.length === 0 && failed > 0) throw new Error(`all ${failed} sources failed for ${kind}:${districtId || '-'}:${lang}`);
    const items = results.flatMap((r, idx) => {
      if (r.ok && !r.value.skipped) return r.value.items.map((it) => ({ ...it, pool: kind }));
      const cached = sourceItems.get(sources[idx].id);
      if (cached && now() - cached.at < 6 * 3_600_000) return cached.items.map((it) => ({ ...it, pool: kind }));
      return [];
    });
    return { items, sourcesOk: ok.length, sourcesFailed: failed, total: sources.length };
  }

  async function getPool(kind, districtId, lang, fresh = false) {
    const key = `pool:${kind}:${districtId || '-'}:${lang}`;
    const loader = () => loadPool(kind, districtId, lang);
    loaders.set(key, loader);
    // fresh: never serve stale-while-revalidating data; wait for the refresh (falls back to stale only if the refresh fails)
    return { key, ...(await poolCache.get(key, loader, { ttlMs: ttlFor(kind), staleMs: fresh ? ttlFor(kind) : 20 * 60_000 })) };
  }

  // ---------- composition (dedupe + cluster + tag) ----------
  function compose(rawItems) {
    const byId = new Map();
    for (const it of rawItems) {
      const prev = byId.get(it.id);
      if (!prev) byId.set(it.id, { ...it, pools: new Set([it.pool]) });
      else prev.pools.add(it.pool);
    }
    const unique = [...byId.values()];
    const clusters = clusterItems(unique, { placesOf: (it) => region.tagGeo(it.title).districtIds });

    return clusters.map((members) => {
      const rep = [...members].sort((a, b) => richness(b) - richness(a) || Date.parse(a.publishedAt) - Date.parse(b.publishedAt))[0];
      const text = [rep.title, rep.summary, ...members.flatMap((m) => m.related.map((r) => r.title))];
      const geo = region.tagGeo(...text);
      const pools = new Set(members.flatMap((m) => [...m.pools]));
      const level = geo.districtIds.length ? 'district' : geo.stateMention || pools.has('state') ? 'state' : 'other';

      const base = classify(rep.title, rep.summary || '');
      const hint = members.map((m) => m.hint).find(Boolean) || null;
      const category = base !== 'general' ? base : hint && CATEGORY_IDS.has(hint) ? hint : 'general';

      const others = new Map();
      for (const m of members) if (m.id !== rep.id && m.source.name !== rep.source.name) others.set(m.source.name, { name: m.source.name, url: m.url, title: m.title, publishedAt: m.publishedAt });
      for (const m of members) for (const r of m.related) if (r.name !== rep.source.name && !others.has(r.name)) others.set(r.name, { name: r.name, url: r.url, title: r.title, publishedAt: null });
      const sources = [...others.values()].slice(0, 8);

      return {
        id: rep.id, title: rep.title, summary: rep.summary, url: rep.url, image: members.find((m) => m.image)?.image || null, video: members.find((m) => m.video)?.video || null,
        publishedAt: rep.publishedAt, source: rep.source, language: rep.language, category,
        geo: { level, districtIds: geo.districtIds, matchedOn: geo.matchedOn.slice(0, 4) },
        coverage: { count: 1 + sources.length, firstReportedAt: members[0].publishedAt, sources },
      };
    });
  }
  const richness = (it) => (it.image ? 2 : 0) + (it.summary ? 2 : 0) + (it.source.url ? 0.5 : 0);

  // ---------- query ----------
  const asList = (v) => (Array.isArray(v) ? v : v ? String(v).split(',') : []).map((s) => s.trim()).filter(Boolean);

  async function gather({ districtId, scope, lang }, fresh = false) {
    const langs = lang === 'all' ? ['en', 'kn'] : [lang];
    const wants = [];
    for (const l of langs) {
      if ((scope === 'district' || scope === 'nearby') && districtId) wants.push(['district', districtId, l]);
      if (scope === 'state' && districtId) wants.push(['district', districtId, l]);
      if (scope !== 'india') wants.push(['state', null, l]);
      if (scope === 'india') wants.push(['india', null, l]);
    }
    const settled = await Promise.allSettled(wants.map(([k, d, l]) => getPool(k, d, l, fresh)));
    const good = settled.filter((s) => s.status === 'fulfilled').map((s) => s.value);
    if (!good.length) {
      const err = new Error('News sources are temporarily unreachable.');
      err.code = 'UPSTREAM_UNAVAILABLE';
      throw err;
    }
    return good;
  }

  function stories(pools, memoKey) {
    const sig = pools.map((p) => `${p.key}@${p.fetchedAt}`).join('|');
    const memo = composeMemo.get(memoKey);
    if (memo && memo.sig === sig) return memo.value;
    const value = compose(pools.flatMap((p) => p.value.items));
    composeMemo.set(memoKey, { sig, value });
    if (composeMemo.size > 200) composeMemo.delete(composeMemo.keys().next().value);
    return value;
  }

  function normalizeParams(p = {}) {
    const district = p.district ? region.findDistrict(p.district) : null;
    const scope = ['district', 'nearby', 'state', 'india'].includes(p.scope) ? p.scope : district ? 'district' : 'state';
    return {
      districtId: district?.id || null,
      scope: district || scope === 'state' || scope === 'india' ? scope : 'state',
      lang: ['en', 'kn', 'all'].includes(p.lang) ? p.lang : 'all',
      category: p.category && CATEGORY_IDS.has(p.category) ? p.category : null,
      windowHours: Math.min(MAX_AGE_HOURS, Math.max(1, Number(p.windowHours) || 48)),
      sort: p.sort === 'top' ? 'top' : 'latest',
      sources: asList(p.sources),
      q: (p.q || '').toString().trim().slice(0, 80),
      limit: Math.min(50, Math.max(1, Number(p.limit) || 20)),
      offset: Math.max(0, Number(p.offset) || 0),
    };
  }

  function applyFilters(list, f) {
    const cutoff = now() - f.windowHours * 3_600_000;
    const near = f.districtId ? new Set(region.nearbyIds(f.districtId)) : null;
    const q = f.q.toLowerCase();
    return list.filter((s) => {
      if (Date.parse(s.publishedAt) < cutoff) return false;
      if (f.scope === 'district' && f.districtId && !s.geo.districtIds.includes(f.districtId)) return false;
      if (f.scope === 'nearby' && near && !s.geo.districtIds.some((d) => near.has(d))) return false;
      if (f.scope === 'state' && s.geo.level === 'other') return false;
      if (f.category && s.category !== f.category) return false;
      if (f.sources.length && !f.sources.includes(s.source.id)) return false;
      if (q && !`${s.title} ${s.summary || ''} ${s.source.name}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function rank(list, f) {
    const t = now();
    const key = f.sort === 'top'
      ? (s) => Math.min(s.coverage.count, 6) * 1.5 + (s.geo.level === 'district' ? 2 : 0) + Math.exp(-(t - Date.parse(s.publishedAt)) / 3_600_000 / 8) * 4
      : (s) => Date.parse(s.publishedAt);
    return [...list].sort((a, b) => key(b) - key(a) || a.id.localeCompare(b.id));
  }

  function statusOf(pools) {
    if (pools.every((p) => p.state === 'fresh' || p.state === 'miss')) {
      return pools.some((p) => p.value.sourcesFailed > 0) ? 'degraded' : 'ok';
    }
    return 'stale';
  }

  async function query(params) {
    const f = normalizeParams(params);
    const pools = await gather(f, params?.fresh === true);
    const memoKey = `${f.scope}:${f.districtId}:${f.lang}`;
    const all = stories(pools, memoKey);
    const filtered = rank(applyFilters(all, f), f);
    const fetchedAt = Math.min(...pools.map((p) => p.fetchedAt));
    return {
      status: statusOf(pools),
      fetchedAt: new Date(fetchedAt).toISOString(),
      generatedAt: new Date(now()).toISOString(),
      query: { district: f.districtId, scope: f.scope, lang: f.lang, category: f.category, windowHours: f.windowHours, sort: f.sort, q: f.q || null },
      total: filtered.length,
      offset: f.offset,
      nextOffset: f.offset + f.limit < filtered.length ? f.offset + f.limit : null,
      sources: { ok: pools.reduce((n, p) => n + p.value.sourcesOk, 0), failed: pools.reduce((n, p) => n + p.value.sourcesFailed, 0) },
      items: filtered.slice(f.offset, f.offset + f.limit),
    };
  }

  /** Cheap "anything new since X?" probe the app polls every ~60s. */
  async function updates(params, since) {
    const f = { ...normalizeParams(params), offset: 0, limit: 50 };
    const pools = await gather(f);
    const all = stories(pools, `${f.scope}:${f.districtId}:${f.lang}`);
    const list = rank(applyFilters(all, f), { ...f, sort: 'latest' });
    const sinceMs = Date.parse(since);
    const newer = Number.isFinite(sinceMs) ? list.filter((s) => Date.parse(s.publishedAt) > sinceMs) : [];
    return {
      newCount: newer.length,
      latestPublishedAt: list[0]?.publishedAt || null,
      fetchedAt: new Date(Math.min(...pools.map((p) => p.fetchedAt))).toISOString(),
      status: statusOf(pools),
    };
  }

  /** Called on an interval: keeps recently requested pools warm so users never wait on publishers. */
  async function warm() {
    for (const key of poolCache.hotKeys()) {
      const loader = loaders.get(key);
      if (loader) {
        const [, kind] = key.split(':');
        await poolCache.get(key, loader, { ttlMs: Math.round(ttlFor(kind) * 0.7), staleMs: 20 * 60_000 }).catch(() => {});
      }
    }
  }

  /** Look a story up by id in the most recently composed feeds (used for notification deep links). */
  function findStory(id) {
    for (const { value } of composeMemo.values()) { const hit = value.find((x) => x.id === id); if (hit) return hit; }
    return null;
  }

  const sourceHealth = () => [...health.values()].sort((a, b) => a.id.localeCompare(b.id));

  return { query, updates, warm, findStory, sourceHealth, normalizeParams, _compose: compose, _poolCache: poolCache };
}
