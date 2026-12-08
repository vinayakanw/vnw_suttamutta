// Pure logic behind the offline-first feed: merging fetched stories into what the user already has.
import type { Story } from '../types';

export const MAX_CACHED = 300;
export const MAX_AGE_MS = 7 * 24 * 3_600_000;

const byNewest = (a: Story, b: Story) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.id.localeCompare(b.id);

/** Merge `incoming` into `existing` (deduped by id, incoming wins), drop >7d old, newest first, capped. */
export function mergeStories(existing: Story[], incoming: Story[], now: number = Date.now()): Story[] {
  const map = new Map<string, Story>();
  for (const s of existing) map.set(s.id, s);
  for (const s of incoming) map.set(s.id, s);
  return [...map.values()]
    .filter((s) => now - Date.parse(s.publishedAt) <= MAX_AGE_MS)
    .sort(byNewest)
    .slice(0, MAX_CACHED);
}

/** Stories in `incoming` the user has not got yet. */
export function findNew(existing: Story[], incoming: Story[]): Story[] {
  const have = new Set(existing.map((s) => s.id));
  return incoming.filter((s) => !have.has(s.id));
}

export const latestPublishedAt = (stories: Story[]): string | null =>
  stories.reduce<string | null>((max, s) => (!max || Date.parse(s.publishedAt) > Date.parse(max) ? s.publishedAt : max), null);

export interface LocalFilters { category: string | null; windowHours: number; sources: string[]; sort: 'latest' | 'top'; lang: 'en' | 'kn' | 'all'; q?: string; muted?: string[] }

/** Client-side filtering so filters feel instant and keep working fully offline. */
export function filterStories(stories: Story[], f: LocalFilters, now: number = Date.now()): Story[] {
  const cutoff = now - f.windowHours * 3_600_000;
  const q = (f.q ?? '').trim().toLowerCase();
  const out = stories.filter((s) =>
    Date.parse(s.publishedAt) >= cutoff &&
    (!f.category || s.category === f.category) &&
    (f.lang === 'all' || s.language === f.lang) &&
    (!f.sources.length || f.sources.includes(s.source.id)) &&
    !(f.muted?.length && f.muted.includes(s.source.id)) &&
    (!q || `${s.title} ${s.summary ?? ''} ${s.source.name}`.toLowerCase().includes(q)));
  if (f.sort === 'top') {
    const score = (s: Story) => Math.min(s.coverage.count, 6) * 1.5 + Math.exp(-(now - Date.parse(s.publishedAt)) / 3_600_000 / 8) * 4;
    return [...out].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id));
  }
  return out;
}
