// Pure, testable "useful" logic: the daily briefing and the weather/safety heads-up.
// Everything is derived from real stories already on the device; nothing is invented.
import type { CategoryId, Story } from '../types';

const HOUR = 3_600_000;

export interface Briefing { total: number; top: Story[]; topCategories: { id: CategoryId; n: number }[]; widelyReported: number }

/** Summary of the last `hours` (default 24): how much happened, what is most widely reported, and in which topics. */
export function buildBriefing(stories: Story[], now: number = Date.now(), hours = 24): Briefing {
  const recent = stories.filter((s) => now - Date.parse(s.publishedAt) <= hours * HOUR);
  const top = [...recent]
    .sort((a, b) => b.coverage.count - a.coverage.count || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 3);
  const counts = new Map<CategoryId, number>();
  for (const s of recent) if (s.category !== 'general') counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  const topCategories = [...counts].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n).slice(0, 3);
  return { total: recent.length, top, topCategories, widelyReported: recent.filter((s) => s.coverage.count >= 3).length };
}

// Wording that signals an actual warning, not just "rain" in general.
const ALERT_RE = /\b(red alert|orange alert|yellow alert|flood warning|flood alert|cyclone|landslide|heavy rain(?:s|fall)? (?:warning|alert)|evacuat|waterlogg|lightning|heatwave|heat wave|dam (?:gates?|outflow)|released from)\b|ಎಚ್ಚರಿಕೆ|ರೆಡ್ ಅಲರ್ಟ್|ಆರೆಂಜ್ ಅಲರ್ಟ್|ಯೆಲ್ಲೋ ಅಲರ್ಟ್|ಪ್ರವಾಹ|ಭೂಕುಸಿತ|ಚಂಡಮಾರುತ|ಸ್ಥಳಾಂತರ|ಸಿಡಿಲು/iu;

/** True if the headline is an actual warning (not just rain news). Used by the heads-up banner, importance and alerts. */
export const isAlertStory = (s: Story): boolean => s.category === 'weather' && ALERT_RE.test(s.title);

/** The freshest weather/safety warning from the last `hours`, if any. We surface it, always attributed to its publisher. */
export function findAlert(stories: Story[], now: number = Date.now(), hours = 12): Story | null {
  const candidates = stories.filter((s) => isAlertStory(s) && now - Date.parse(s.publishedAt) <= hours * HOUR);
  candidates.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return candidates[0] ?? null;
}

export const isNew = (s: Story, now: number = Date.now(), minutes = 30) => now - Date.parse(s.publishedAt) < minutes * 60_000;
