import { importance, isImportant, rankImportant } from '../src/lib/importance';
import { pickAlert, shouldAlert } from '../src/lib/alerts';
import { storyFromPush } from '../src/lib/routing';
import { clearStoryCache, recallStory, rememberStory } from '../src/lib/storyCache';
import { DEFAULT_NOTIFICATIONS } from '../src/lib/defaults';
import { story } from '../test-utils/story';

const NOW = Date.parse('2026-11-21T10:00:00Z');
const cov = (n: number) => ({ count: n, firstReportedAt: new Date(NOW).toISOString(), sources: [] });
const prefs = (over = {}) => ({ ...DEFAULT_NOTIFICATIONS, ...over });
const at = (h: number, m = 0) => new Date(2026, 10, 21, h, m); // local-time Date for quiet-hours tests

describe('importance (Must-know / Trending)', () => {
  it('ranks widely reported, local and fresh stories above single-source old ones', () => {
    const big = story({ id: 'big', minutesAgo: 30, now: NOW, coverage: cov(5) });
    const old = story({ id: 'old', minutesAgo: 60 * 20, now: NOW, coverage: cov(1) });
    const fresh = story({ id: 'fresh', minutesAgo: 5, now: NOW, coverage: cov(1) });
    expect(rankImportant([old, fresh, big], { now: NOW, districtId: 'belagavi' }).map((r) => r.story.id)).toEqual(['big', 'fresh', 'old']);
  });
  it('explains itself with reasons', () => {
    const r = importance(story({ minutesAgo: 20, now: NOW, coverage: cov(4) }), NOW, 'belagavi');
    expect(r.reasons).toEqual(['outlets', 'local', 'fresh']);
  });
  it('treats a real weather warning as important even with one source', () => {
    const w = story({ category: 'weather', minutesAgo: 30, now: NOW, title: 'Orange alert issued for the district today' });
    expect(isImportant(w)).toBe(true);
    expect(importance(w, NOW).reasons).toContain('alert');
    expect(isImportant(story({ minutesAgo: 30, now: NOW }))).toBe(false);
  });
  it('only considers the requested window and respects the limit', () => {
    const list = [story({ id: 'a', minutesAgo: 10, now: NOW }), story({ id: 'b', minutesAgo: 60 * 30, now: NOW }), story({ id: 'c', minutesAgo: 20, now: NOW })];
    expect(rankImportant(list, { now: NOW, hours: 24 }).map((r) => r.story.id).sort()).toEqual(['a', 'c']);
    expect(rankImportant(list, { now: NOW, hours: 24, limit: 1 })).toHaveLength(1);
  });
});

describe('notification preferences', () => {
  const now = at(12);
  const s = (over = {}) => story({ minutesAgo: 5, now: now.getTime(), ...over });
  it('alerts for a fresh story by default', () => { expect(shouldAlert(s(), prefs(), now)).toBe(true); });
  it('respects the master switch', () => { expect(shouldAlert(s(), prefs({ enabled: false }), now)).toBe(false); });
  it('filters by topic; empty list means all topics', () => {
    expect(shouldAlert(s({ category: 'sports' }), prefs({ categories: ['weather'] }), now)).toBe(false);
    expect(shouldAlert(s({ category: 'weather' }), prefs({ categories: ['weather'] }), now)).toBe(true);
    expect(shouldAlert(s({ category: 'general' }), prefs({ categories: ['weather'] }), now)).toBe(false);
    expect(shouldAlert(s({ category: 'sports' }), prefs({ categories: [] }), now)).toBe(true);
  });
  it('"important only" requires 3+ outlets or a weather warning', () => {
    expect(shouldAlert(s(), prefs({ breakingOnly: true }), now)).toBe(false);
    expect(shouldAlert(s({ coverage: cov(3) }), prefs({ breakingOnly: true }), now)).toBe(true);
    expect(shouldAlert(s({ category: 'weather', title: 'Red alert for coastal districts this evening' }), prefs({ breakingOnly: true }), now)).toBe(true);
  });
  it('quiet hours silence 22:00 to 07:00 only', () => {
    expect(shouldAlert(story({ minutesAgo: 5, now: at(23).getTime() }), prefs({ quietHours: true }), at(23))).toBe(false);
    expect(shouldAlert(story({ minutesAgo: 5, now: at(6, 30).getTime() }), prefs({ quietHours: true }), at(6, 30))).toBe(false);
    expect(shouldAlert(story({ minutesAgo: 5, now: at(7).getTime() }), prefs({ quietHours: true }), at(7))).toBe(true);
    expect(shouldAlert(story({ minutesAgo: 5, now: at(23).getTime() }), prefs({ quietHours: false }), at(23))).toBe(true);
  });
  it('never alerts for backlog older than 90 minutes (e.g. after a long offline spell)', () => {
    expect(shouldAlert(story({ minutesAgo: 120, now: now.getTime() }), prefs(), now)).toBe(false);
  });
  it('announces the most widely reported story and counts the rest', () => {
    const a = s({ id: 'a', category: 'civic' }), b = s({ id: 'b', category: 'civic', coverage: cov(4) }), c = s({ id: 'c', category: 'sports' });
    const pick = pickAlert([a, b, c], prefs({ categories: ['civic', 'sports'] }), now);
    expect(pick?.story.id).toBe('b');
    expect(pick?.extra).toBe(2);
    expect(pickAlert([a], prefs({ enabled: false }), now)).toBeNull();
  });
});

describe('notification tap routing', () => {
  const payload = { storyId: 'x1', story: { id: 'x1', title: 'Road closed near the market after a water main burst', url: 'https://pub.test/a', publishedAt: '2026-11-21T09:30:00Z', source: { id: 'pub', name: 'Pub' }, category: 'civic', districtId: 'belagavi', count: 3 } };
  it('builds a displayable story from the payload alone (no network, not in the feed)', () => {
    const s = storyFromPush(payload as any)!;
    expect(s.id).toBe('x1');
    expect(s.source.name).toBe('Pub');
    expect(s.geo.districtIds).toEqual(['belagavi']);
    expect(s.coverage.count).toBe(3);
  });
  it('rejects unusable or unsafe payloads', () => {
    expect(storyFromPush(null)).toBeNull();
    expect(storyFromPush({ storyId: 'x' } as any)).toBeNull();
    expect(storyFromPush({ story: { ...payload.story, url: 'javascript:alert(1)' } } as any)).toBeNull();
    expect(storyFromPush({ story: { ...payload.story, publishedAt: 'nope' } } as any)).toBeNull();
  });
  it('remembers stories so a tap can open them even before they are in the feed', () => {
    clearStoryCache();
    const s = story({ id: 'cached' });
    rememberStory(s);
    expect(recallStory('cached')?.id).toBe('cached');
    expect(recallStory('missing')).toBeNull();
  });
});
