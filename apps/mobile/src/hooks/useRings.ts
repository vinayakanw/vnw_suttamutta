import { useMemo } from 'react';
import type { Ring } from '../components/StoriesRail';
import { CATEGORY_LIST } from '../lib/categories';
import { useFeed } from '../state/feed';
import { useLibrary } from '../state/library';
import { useSettings, useT } from '../state/settings';
import { filterStories } from '../lib/merge';
import type { CategoryId, Story } from '../types';

export interface RingData { key: string; label: string; category: CategoryId | null; stories: Story[]; unseen: number }

const MAX_PER_RING = 15;

/** Rings = "Top Stories" plus one per topic that has stories right now. All values come from the live (or saved) feed. */
export function useRingData(): RingData[] {
  const t = useT();
  const { stories } = useFeed();
  const { ringSeenAt } = useLibrary();
  const { filters, language, mutedSources } = useSettings();

  return useMemo(() => {
    const inWindow = filterStories(stories, { ...filters, category: null, sources: [], sort: 'latest', muted: mutedSources });
    const unseen = (list: Story[], key: string) => list.filter((s) => Date.parse(s.publishedAt) > (ringSeenAt[key] ?? 0)).length;
    const allStories = inWindow.slice(0, MAX_PER_RING);
    const all: RingData = {
      key: 'all', category: null, stories: allStories, unseen: unseen(allStories, 'all'),
      label: t('editionTop'),
    };
    const topics: RingData[] = [];
    for (const c of CATEGORY_LIST) {
      const list = inWindow.filter((s) => s.category === c.id).slice(0, MAX_PER_RING);
      if (list.length) topics.push({ key: c.id, category: c.id, label: c[language], stories: list, unseen: unseen(list, c.id) });
    }
    topics.sort((a, b) => Number(b.unseen > 0) - Number(a.unseen > 0) || b.unseen - a.unseen);
    return all.stories.length ? [all, ...topics] : topics;
  }, [stories, ringSeenAt, filters, language, mutedSources, t]);
}

/** Rings for the home screen rail (thumbnail = the newest distinct real photo in that ring). */
export function useRings(onOpen: (key: string) => void): Ring[] {
  const data = useRingData();
  const { dataSaver } = useSettings();
  return useMemo(() => {
    const used = new Set<string>();
    return data.map((r) => {
      let photo: string | null = null;
      if (!dataSaver) {
        photo = r.stories.find((s) => s.image && !used.has(s.image))?.image ?? r.stories.find((s) => s.image)?.image ?? null;
        if (photo) used.add(photo);
      }
      return {
        key: r.key, label: r.label, unseen: r.unseen > 0, count: r.unseen, photo,
        monogram: r.stories[0]?.source.name ?? r.label,
        onPress: () => onOpen(r.key),
      };
    });
  }, [data, onOpen, dataSaver]);
}
