import type { Lang } from '../types';

const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Saturday, 21 November 2026" (or Kannada if the runtime supports it). Never throws. */
export function dateline(lang: Lang, now: Date = new Date()): string {
  try {
    const s = new Intl.DateTimeFormat(lang === 'kn' ? 'kn-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
    if (s) return s;
  } catch { /* fall through */ }
  return `${EN_DAYS[now.getDay()]}, ${now.getDate()} ${EN_MONTHS[now.getMonth()]} ${now.getFullYear()}`;
}
