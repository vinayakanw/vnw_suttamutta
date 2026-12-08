// "Must-know" and "Trending": a transparent importance score. No hidden editorial weights, no engagement data.
// It uses only signals we can show the reader as reasons. Mirrored in apps/api/src/news/importance.js: keep them identical.
import type { Story } from '../types';
import { isAlertStory } from './insights';

const HOUR = 3_600_000;
export type Reason = 'outlets' | 'alert' | 'local' | 'fresh';
export interface Ranked { story: Story; score: number; reasons: Reason[] }

/** Important = confirmed by several outlets, or an actual safety/weather warning. Also drives "important news only" alerts. */
export const isImportant = (s: Story): boolean => s.coverage.count >= 3 || isAlertStory(s);

export function importance(story: Story, now: number = Date.now(), districtId: string | null = null): Ranked {
  const ageH = Math.max(0, (now - Date.parse(story.publishedAt)) / HOUR);
  const reasons: Reason[] = [];
  let score = Math.min(story.coverage.count, 8) * 2;                 // agreement between outlets: our best accuracy signal
  score += Math.exp(-ageH / 6) * 6;                                  // recency (half-life about 4 hours)
  if (districtId && story.geo.districtIds.includes(districtId)) { score += 3; reasons.push('local'); }
  else if (story.geo.level === 'district') score += 1;
  if (isAlertStory(story)) { score += 5; reasons.push('alert'); }
  if (story.coverage.count >= 3) reasons.unshift('outlets');
  if (ageH < 1) reasons.push('fresh');
  return { story, score, reasons };
}

/** Top stories of the last `hours`, best first. */
export function rankImportant(stories: Story[], opts: { now?: number; districtId?: string | null; hours?: number; limit?: number } = {}): Ranked[] {
  const { now = Date.now(), districtId = null, hours = 24, limit = 10 } = opts;
  return stories
    .filter((s) => now - Date.parse(s.publishedAt) <= hours * HOUR)
    .map((s) => importance(s, now, districtId))
    .sort((a, b) => b.score - a.score || Date.parse(b.story.publishedAt) - Date.parse(a.story.publishedAt) || a.story.id.localeCompare(b.story.id))
    .slice(0, limit);
}
