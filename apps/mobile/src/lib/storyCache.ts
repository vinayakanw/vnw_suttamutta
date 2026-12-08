import type { Story } from '../types';

// Stories we must be able to open even though they are not (yet) in the visible feed:
// the one in a notification banner, one tapped in an OS notification, or one fetched by id.
const cache = new Map<string, Story>();
const MAX = 100;

export function rememberStory(story: Story) {
  cache.delete(story.id);
  cache.set(story.id, story);
  while (cache.size > MAX) cache.delete(cache.keys().next().value as string);
}
export const recallStory = (id: string): Story | null => cache.get(id) ?? null;
export const clearStoryCache = () => cache.clear();
