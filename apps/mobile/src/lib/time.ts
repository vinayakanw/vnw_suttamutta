import type { Lang } from '../types';
import { translate } from '../i18n';

/** "5 min ago" / "2 h ago" / "yesterday" in the UI language. Uses the publisher's timestamp, never "now". */
export function timeAgo(iso: string | null | undefined, lang: Lang, now: number = Date.now()): string {
  if (!iso) return '';
  const ms = now - Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return translate(lang, 'justNow');
  if (min < 60) return translate(lang, 'minAgo', { n: min });
  const hr = Math.floor(min / 60);
  if (hr < 24) return translate(lang, 'hrAgo', { n: hr });
  const day = Math.floor(hr / 24);
  return day === 1 ? translate(lang, 'yesterday') : translate(lang, 'daysAgo', { n: day });
}

export const isFresh = (iso: string, now: number = Date.now(), withinMin = 30) => now - Date.parse(iso) < withinMin * 60_000;
