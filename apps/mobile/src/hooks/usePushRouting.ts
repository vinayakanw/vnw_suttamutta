import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { getPushProvider } from '../lib/push';
import { storyFromPush, storyRoute, type PushData } from '../lib/routing';
import { rememberStory } from '../lib/storyCache';

/** Tapping an OS notification opens exactly that story: warm start, cold start, and even if it was never in the feed. */
export function usePushRouting() {
  const router = useRouter();
  useEffect(() => {
    const p = getPushProvider();
    if (!p) return;
    const open = (raw: unknown) => {
      const data = raw as PushData | null;
      const story = storyFromPush(data);
      if (story) rememberStory(story);              // we can render it instantly from the payload
      const id = story?.id ?? data?.storyId;
      if (id) router.push(storyRoute(id));           // otherwise the story screen fetches it by id
    };
    const unsub = p.subscribeOpen?.(open);
    p.getInitialOpen?.().then((d) => { if (d) open(d); }).catch(() => {});
    return () => { unsub?.(); };
  }, [router]);
}
