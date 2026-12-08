// Notification tap routing: turn a push payload into a Story we can show immediately, and the route to open it.
import type { CategoryId, Story } from '../types';

export interface PushData { storyId?: string; story?: Partial<Story> & { districtId?: string | null; count?: number } }

const CATS = new Set(['civic', 'weather', 'politics', 'crime', 'agri', 'education', 'business', 'sports', 'cinema', 'tech', 'health', 'general']);

/** Build a displayable Story from the minimal payload the server puts in a notification. Returns null if it is unusable. */
export function storyFromPush(data: PushData | null | undefined): Story | null {
  const p = data?.story;
  const id = p?.id ?? data?.storyId;
  if (!p || !id || typeof p.title !== 'string' || typeof p.url !== 'string' || !/^https?:\/\//.test(p.url)) return null;
  const when = typeof p.publishedAt === 'string' && !Number.isNaN(Date.parse(p.publishedAt)) ? p.publishedAt : null;
  if (!when) return null;
  const district = p.districtId ?? null;
  return {
    id, title: p.title, summary: typeof p.summary === 'string' ? p.summary : null, url: p.url, image: typeof p.image === 'string' ? p.image : null,
    publishedAt: when,
    source: { id: p.source?.id ?? 'source', name: p.source?.name ?? 'Source', url: null },
    language: p.language === 'kn' ? 'kn' : 'en',
    category: (CATS.has(String(p.category)) ? p.category : 'general') as CategoryId | 'general',
    geo: { level: district ? 'district' : 'state', districtIds: district ? [district] : [], matchedOn: [] },
    coverage: { count: Math.max(1, Number(p.count) || 1), firstReportedAt: when, sources: [] },
  };
}

export const storyRoute = (id: string) => ({ pathname: '/story/[id]' as const, params: { id } });
