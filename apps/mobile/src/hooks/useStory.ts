import { useEffect, useState } from 'react';
import type { Story } from '../types';
import { api } from '../lib/api';
import { recallStory, rememberStory } from '../lib/storyCache';
import { useFeed } from '../state/feed';
import { useLibrary } from '../state/library';

/**
 * Resolve a story by id: live feed, saved stories, the notification/story cache, and finally the server.
 * `loading` is true only while that last network lookup is running.
 */
export function useStory(id: string | undefined): { story: Story | null; loading: boolean } {
  const { stories } = useFeed();
  const { saved } = useLibrary();
  const local = id ? (stories.find((s) => s.id === id) ?? saved.find((s) => s.id === id) ?? recallStory(id)) : null;
  const [remote, setRemote] = useState<Story | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id || local) return;
    let live = true;
    setLoading(true);
    api.story(id)
      .then((r) => { if (live) { rememberStory(r.story); setRemote(r.story); } })
      .catch(() => { /* not found or offline: the screen shows its empty state */ })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [id, local]);

  return { story: local ?? remote, loading };
}
