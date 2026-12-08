import { filterStories, findNew, latestPublishedAt, mergeStories, MAX_CACHED } from '../src/lib/merge';
import { story } from '../test-utils/story';

const NOW = Date.parse('2026-11-21T10:00:00Z');
const base = { windowHours: 72, category: null, sources: [] as string[], sort: 'latest' as const, lang: 'all' as const };

describe('mergeStories (offline-first sync)', () => {
  it('dedupes by id, lets incoming win, sorts newest first', () => {
    const a = story({ id: 'a', minutesAgo: 60, now: NOW, title: 'old title of story a here' });
    const b = story({ id: 'b', minutesAgo: 5, now: NOW });
    const a2 = { ...a, title: 'updated title of story a here', coverage: { ...a.coverage, count: 3 } };
    const out = mergeStories([a, b], [a2], NOW);
    expect(out.map((s) => s.id)).toEqual(['b', 'a']);
    expect(out[1].coverage.count).toBe(3);
  });
  it('drops stories older than 7 days', () => {
    const old = story({ id: 'old', minutesAgo: 8 * 24 * 60, now: NOW });
    const ok = story({ id: 'ok', minutesAgo: 6 * 24 * 60, now: NOW });
    expect(mergeStories([old, ok], [], NOW).map((s) => s.id)).toEqual(['ok']);
  });
  it('caps the cache size', () => {
    const many = Array.from({ length: MAX_CACHED + 40 }, (_, i) => story({ id: `m${i}`, minutesAgo: i, now: NOW }));
    expect(mergeStories(many, [], NOW)).toHaveLength(MAX_CACHED);
  });
  it('is stable for equal timestamps', () => {
    const x = story({ id: 'x', minutesAgo: 5, now: NOW }), y = story({ id: 'y', minutesAgo: 5, now: NOW });
    expect(mergeStories([y, x], [], NOW).map((s) => s.id)).toEqual(['x', 'y']);
  });
});

describe('findNew / latestPublishedAt (powers the "N new stories" pill)', () => {
  it('returns only stories the user does not have', () => {
    const a = story({ id: 'a', now: NOW }), b = story({ id: 'b', now: NOW }), c = story({ id: 'c', now: NOW });
    expect(findNew([a], [a, b, c]).map((s) => s.id)).toEqual(['b', 'c']);
    expect(findNew([a, b, c], [a, b, c])).toEqual([]);
  });
  it('finds the newest timestamp, or null for an empty list', () => {
    const a = story({ minutesAgo: 30, now: NOW }), b = story({ minutesAgo: 2, now: NOW });
    expect(latestPublishedAt([a, b])).toBe(b.publishedAt);
    expect(latestPublishedAt([])).toBeNull();
  });
});

describe('filterStories (instant and fully offline)', () => {
  const list = [
    story({ id: '1', category: 'weather', minutesAgo: 30, now: NOW, language: 'en', title: 'Heavy rain lashes Gokak town today' }),
    story({ id: '2', category: 'agri', minutesAgo: 600, now: NOW, language: 'kn', source: { id: 'tv9', name: 'TV9 Kannada', url: null }, title: 'ರೈತರ ಪ್ರತಿಭಟನೆ ಬೆಳಗಾವಿಯಲ್ಲಿ ಇಂದು' }),
    story({ id: '3', category: 'agri', minutesAgo: 60 * 50, now: NOW, title: 'Sugarcane price hike demanded by farmers' }),
  ];
  it('applies time window', () => { expect(filterStories(list, { ...base, windowHours: 1 }, NOW).map((s) => s.id)).toEqual(['1']); });
  it('applies category, language, sources', () => {
    expect(filterStories(list, { ...base, category: 'agri' }, NOW).map((s) => s.id)).toEqual(['2', '3']);
    expect(filterStories(list, { ...base, lang: 'kn' }, NOW).map((s) => s.id)).toEqual(['2']);
    expect(filterStories(list, { ...base, sources: ['tv9'] }, NOW).map((s) => s.id)).toEqual(['2']);
  });
  it('hides muted sources', () => { expect(filterStories(list, { ...base, muted: ['tv9'] }, NOW).map((s) => s.id)).toEqual(['1', '3']); });
  it('searches title and source, including Kannada', () => {
    expect(filterStories(list, { ...base, q: 'gokak' }, NOW).map((s) => s.id)).toEqual(['1']);
    expect(filterStories(list, { ...base, q: 'ಬೆಳಗಾವಿ' }, NOW).map((s) => s.id)).toEqual(['2']);
    expect(filterStories(list, { ...base, q: 'tv9' }, NOW).map((s) => s.id)).toEqual(['2']);
  });
  it('"most reported" ranks widely covered stories first', () => {
    const wide = story({ id: 'w', minutesAgo: 200, now: NOW, coverage: { count: 5, firstReportedAt: new Date(NOW).toISOString(), sources: [] } });
    const fresh = story({ id: 'f', minutesAgo: 1, now: NOW });
    expect(filterStories([fresh, wide], { ...base, sort: 'top' }, NOW)[0].id).toBe('w');
  });
});
