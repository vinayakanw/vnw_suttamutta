// Push notifications for new stories (Expo Push Service). The app registers a device token + preferences;
// every tick we look for stories that appeared since the last tick and send each matching device ONE notification.
//
// Rules (mirrored by the in-app banner, apps/mobile/src/lib/alerts.ts):
//   * first sight of a district only "seeds" what exists, so nobody is blasted with old news
//   * per-device topic filter, "important only", quiet hours in the DEVICE's timezone
//   * never for stories older than 90 minutes; never the same story twice; at most N per hour
//   * tokens the push service reports as dead are removed
import { importance, isImportant } from './importance.js';

export const TOKEN_RE = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{10,}\]$/;
const MIN = 60_000;

export function createNotifier({ engine, region, store = null, fetchImpl = globalThis.fetch, pushUrl = 'https://exp.host/--/api/v2/push/send', now = () => Date.now(), log = () => {}, maxPerHour = 4, maxAgeMin = 90 }) {
  const devices = new Map();   // token -> device
  const seen = new Map();      // scopeKey -> Set(story ids)

  function setDevice({ token, districtId = null, language = 'en', prefs }) {
    const prev = devices.get(token);
    const entry = {
      token, districtId, language,
      prefs: { categories: [], breakingOnly: false, quietHours: false, tzOffsetMin: 0, ...prefs },
      sentIds: prev?.sentIds ?? new Set(), sentLog: prev?.sentLog ?? [], registeredAt: prev?.registeredAt ?? now(),
    };
    devices.set(token, entry);
    return entry;
  }

  function register(d) {
    const entry = setDevice(d);
    store?.saveDevice?.({ token: entry.token, districtId: entry.districtId, language: entry.language, prefs: entry.prefs }).catch(() => {});
  }
  const unregister = (token) => {
    devices.delete(token);
    store?.removeDevice?.(token).catch(() => {});
  };
  async function hydrate() {
    if (!store?.listDevices) return;
    const rows = await store.listDevices().catch(() => []);
    for (const r of rows) if (r?.token && !devices.has(r.token)) setDevice(r);
  }

  function localHour(tzOffsetMin, t) { return new Date(t + tzOffsetMin * MIN).getUTCHours(); }

  function shouldPush(story, device, t) {
    const p = device.prefs;
    if (t - Date.parse(story.publishedAt) > maxAgeMin * MIN) return false;
    if (p.categories.length && !(story.category !== 'general' && p.categories.includes(story.category))) return false;
    if (p.breakingOnly && !isImportant(story)) return false;
    if (p.quietHours) { const h = localHour(p.tzOffsetMin, t); if (h >= 22 || h < 7) return false; }
    return true;
  }

  const payloadStory = (s, districtId) => ({
    id: s.id, title: s.title, url: s.url, publishedAt: s.publishedAt, source: { id: s.source.id, name: s.source.name },
    category: s.category, language: s.language, districtId: s.geo.districtIds[0] ?? districtId, count: s.coverage.count,
  });

  async function tick() {
    const t = now();
    const groups = new Map();
    for (const d of devices.values()) {
      const key = d.districtId ?? '*';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(d);
    }
    const messages = [];

    for (const [key, list] of groups) {
      let stories;
      try {
        stories = (await engine.query({ district: key === '*' ? undefined : key, scope: key === '*' ? 'state' : 'district', lang: 'all', windowHours: 3, sort: 'latest', limit: 50, fresh: true })).items;
      } catch { continue; } // upstream down: try again next tick
      const known = seen.get(key);
      if (!known) { seen.set(key, new Set(stories.map((s) => s.id))); continue; } // first sight: seed only
      const fresh = stories.filter((s) => !known.has(s.id));
      for (const s of fresh) known.add(s.id);
      while (known.size > 800) known.delete(known.values().next().value);
      if (!fresh.length) continue;

      for (const d of list) {
        d.sentLog = d.sentLog.filter((x) => t - x < 60 * MIN);
        if (d.sentLog.length >= maxPerHour) continue;
        const cands = fresh.filter((s) => !d.sentIds.has(s.id) && shouldPush(s, d, t));
        if (!cands.length) continue;
        cands.sort((a, b) => importance(b, t, d.districtId).score - importance(a, t, d.districtId).score);
        const best = cands[0];
        const dist = region.byId.get(d.districtId);
        const place = dist ? (d.language === 'kn' ? dist.nameKn : dist.name) : d.language === 'kn' ? 'ಕರ್ನಾಟಕ' : 'Karnataka';
        const more = cands.length - 1;
        messages.push({
          device: d, ids: cands.map((s) => s.id),
          body: {
            to: d.token, sound: 'default', priority: 'high', channelId: 'news',
            title: d.language === 'kn' ? `${place}: ಹೊಸ ಸುದ್ದಿ` : `New in ${place}`,
            body: more > 0 ? `${best.title}  (+${more} ${d.language === 'kn' ? 'ಇನ್ನಷ್ಟು' : 'more'})` : best.title,
            data: { storyId: best.id, story: payloadStory(best, d.districtId) },
          },
        });
      }
    }
    return send(messages, t);
  }

  async function send(messages, t) {
    let sent = 0, removed = 0;
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      try {
        const res = await fetchImpl(pushUrl, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(chunk.map((m) => m.body)) });
        const json = await res.json();
        chunk.forEach((m, idx) => {
          const ticket = json?.data?.[idx];
          if (ticket?.status === 'ok') { sent++; m.ids.forEach((id) => m.device.sentIds.add(id)); m.device.sentLog.push(t); }
          else if (ticket?.details?.error === 'DeviceNotRegistered') { devices.delete(m.device.token); store?.removeDevice?.(m.device.token).catch(() => {}); removed++; }
        });
      } catch (e) { log('push-failed', { error: String(e.message || e) }); }
    }
    return { sent, removed };
  }

  return { register, unregister, hydrate, tick, size: () => devices.size, _devices: devices };
}
