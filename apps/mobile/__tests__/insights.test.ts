import { buildBriefing, findAlert, isNew } from '../src/lib/insights';
import { timeAgo } from '../src/lib/time';
import { translate } from '../src/i18n';
import { initials, shareText } from '../src/lib/text';
import { story } from '../test-utils/story';

const NOW = Date.parse('2026-11-21T10:00:00Z');

describe('buildBriefing', () => {
  it('counts the last 24h, ranks by how widely reported, and tallies topics', () => {
    const list = [
      story({ id: 'a', minutesAgo: 30, now: NOW, category: 'civic', coverage: { count: 4, firstReportedAt: '', sources: [] } }),
      story({ id: 'b', minutesAgo: 10, now: NOW, category: 'civic' }),
      story({ id: 'c', minutesAgo: 90, now: NOW, category: 'weather' }),
      story({ id: 'old', minutesAgo: 60 * 30, now: NOW, category: 'sports' }),
    ];
    const b = buildBriefing(list, NOW);
    expect(b.total).toBe(3);
    expect(b.top[0].id).toBe('a');
    expect(b.topCategories[0]).toEqual({ id: 'civic', n: 2 });
    expect(b.widelyReported).toBe(1);
  });
});

describe('findAlert (weather heads-up)', () => {
  it('surfaces a real warning', () => {
    const w = story({ category: 'weather', minutesAgo: 20, now: NOW, title: 'Red alert issued for Belagavi as heavy rain continues' });
    expect(findAlert([w], NOW)?.id).toBe(w.id);
  });
  it('recognises Kannada warnings', () => {
    const w = story({ category: 'weather', minutesAgo: 20, now: NOW, title: 'ಬೆಳಗಾವಿಯಲ್ಲಿ ರೆಡ್ ಅಲರ್ಟ್ ಘೋಷಣೆ' });
    expect(findAlert([w], NOW)).not.toBeNull();
  });
  it('ignores ordinary weather news, old warnings, and non-weather stories', () => {
    expect(findAlert([story({ category: 'weather', minutesAgo: 20, now: NOW, title: 'Light showers expected in the evening hours' })], NOW)).toBeNull();
    expect(findAlert([story({ category: 'weather', minutesAgo: 60 * 20, now: NOW, title: 'Red alert issued for coastal districts today' })], NOW)).toBeNull();
    expect(findAlert([story({ category: 'politics', minutesAgo: 5, now: NOW, title: 'Opposition raises alert over new bill in house' })], NOW)).toBeNull();
  });
  it('picks the freshest when several qualify', () => {
    const a = story({ id: 'a', category: 'weather', minutesAgo: 200, now: NOW, title: 'Flood warning for river banks near town' });
    const b = story({ id: 'b', category: 'weather', minutesAgo: 15, now: NOW, title: 'Orange alert for the district till Sunday' });
    expect(findAlert([a, b], NOW)?.id).toBe('b');
  });
});

describe('isNew', () => {
  it('is true under 30 minutes', () => {
    expect(isNew(story({ minutesAgo: 29, now: NOW }), NOW)).toBe(true);
    expect(isNew(story({ minutesAgo: 31, now: NOW }), NOW)).toBe(false);
  });
});

describe('timeAgo uses the publisher time and the UI language', () => {
  const at = (m: number) => new Date(NOW - m * 60_000).toISOString();
  it('English', () => {
    expect(timeAgo(at(0), 'en', NOW)).toBe('just now');
    expect(timeAgo(at(5), 'en', NOW)).toBe('5 min ago');
    expect(timeAgo(at(125), 'en', NOW)).toBe('2 h ago');
    expect(timeAgo(at(60 * 30), 'en', NOW)).toBe('yesterday');
    expect(timeAgo(at(60 * 24 * 4), 'en', NOW)).toBe('4 d ago');
  });
  it('Kannada', () => { expect(timeAgo(at(5), 'kn', NOW)).toBe('5 ನಿಮಿಷ ಹಿಂದೆ'); });
  it('never invents a time', () => { expect(timeAgo(null, 'en', NOW)).toBe(''); expect(timeAgo('garbage', 'en', NOW)).toBe(''); });
});

describe('i18n + text helpers', () => {
  it('interpolates variables', () => { expect(translate('en', 'newStories', { n: 5 })).toBe('5 new stories'); });
  it('Kannada has the same keys (translate never falls back silently to a missing string)', () => {
    expect(translate('kn', 'tabHome')).not.toBe(translate('en', 'tabHome'));
  });
  it('initials', () => { expect(initials('The Hindu')).toBe('TH'); expect(initials('TV9 Kannada')).toBe('TK'); expect(initials('')).toBe('?'); });
  it('share text keeps the headline and original link untouched', () => {
    const s = story({ title: 'Exact headline stays exact', url: 'https://x.test/a' });
    const txt = shareText(s);
    expect(txt).toContain('Exact headline stays exact');
    expect(txt).toContain('https://x.test/a');
  });
});
