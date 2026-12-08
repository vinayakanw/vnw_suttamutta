import type { Story } from '../src/types';

let n = 0;
/** Build a Story with sensible defaults; `minutesAgo` is relative to `now`. */
export function story(over: Partial<Story> & { minutesAgo?: number; now?: number } = {}): Story {
  const now = over.now ?? Date.now();
  const { minutesAgo = 10, now: _n, ...rest } = over;
  n += 1;
  return {
    id: `s${n}`, title: `Test headline number ${n} about something`, summary: null, url: `https://example.test/${n}`, image: null,
    publishedAt: new Date(now - minutesAgo * 60_000).toISOString(),
    source: { id: 'the-hindu', name: 'The Hindu', url: null }, language: 'en', category: 'general',
    geo: { level: 'district', districtIds: ['belagavi'], matchedOn: [] },
    coverage: { count: 1, firstReportedAt: new Date(now - minutesAgo * 60_000).toISOString(), sources: [] },
    ...rest,
  } as Story;
}
