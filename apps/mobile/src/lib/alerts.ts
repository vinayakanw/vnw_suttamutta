// Pure decision logic for new-story alerts. Mirrors apps/api/src/news/notifier.js so in-app and push behave identically.
import type { NotificationPrefs, Story } from '../types';
import { isImportant } from './importance';

const MIN = 60_000;
/** Stories older than this are "backlog" (e.g. after a long offline spell) and never trigger an alert. */
export const ALERT_MAX_AGE_MIN = 90;

export function inQuietHours(now: Date): boolean {
  const h = now.getHours();
  return h >= 22 || h < 7;
}

export function shouldAlert(story: Story, prefs: NotificationPrefs, now: Date = new Date()): boolean {
  if (!prefs.enabled) return false;
  if (prefs.quietHours && inQuietHours(now)) return false;
  if (now.getTime() - Date.parse(story.publishedAt) > ALERT_MAX_AGE_MIN * MIN) return false;
  if (prefs.categories.length && !(story.category !== 'general' && prefs.categories.includes(story.category))) return false;
  if (prefs.breakingOnly && !isImportant(story)) return false;
  return true;
}

/** Choose ONE story to announce (most widely reported, then newest) and how many other new ones qualified. */
export function pickAlert(fresh: Story[], prefs: NotificationPrefs, now: Date = new Date()): { story: Story; extra: number } | null {
  const ok = fresh.filter((s) => shouldAlert(s, prefs, now));
  if (!ok.length) return null;
  ok.sort((a, b) => b.coverage.count - a.coverage.count || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return { story: ok[0], extra: ok.length - 1 };
}
