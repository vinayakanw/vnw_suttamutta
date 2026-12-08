// Navigation rules of the story viewer (Instagram-style): tap right / left, auto-advance, finish a ring then move to the next ring.
// Pure functions so the behaviour is unit-tested independently of any UI.
export interface Pos { ring: number; story: number }
export type Counts = number[]; // number of stories in each ring (empty rings are skipped)

const nextRingWithStories = (counts: Counts, from: number, dir: 1 | -1): number => {
  for (let r = from + dir; r >= 0 && r < counts.length; r += dir) if (counts[r] > 0) return r;
  return -1;
};

/** Next slide: the next story, else the first story of the next ring, else null (= viewer is finished). */
export function nextPos(p: Pos, counts: Counts): Pos | null {
  if (p.story + 1 < (counts[p.ring] ?? 0)) return { ring: p.ring, story: p.story + 1 };
  const r = nextRingWithStories(counts, p.ring, 1);
  return r === -1 ? null : { ring: r, story: 0 };
}

/** Previous slide: the previous story, else the LAST story of the previous ring, else stay (can't go before the start). */
export function prevPos(p: Pos, counts: Counts): Pos {
  if (p.story > 0) return { ring: p.ring, story: p.story - 1 };
  const r = nextRingWithStories(counts, p.ring, -1);
  return r === -1 ? { ring: p.ring, story: 0 } : { ring: r, story: counts[r] - 1 };
}

/** Jump to the first story of the next / previous ring (horizontal swipe). Returns null at the very end. */
export function nextRing(p: Pos, counts: Counts): Pos | null {
  const r = nextRingWithStories(counts, p.ring, 1);
  return r === -1 ? null : { ring: r, story: 0 };
}
export function prevRing(p: Pos, counts: Counts): Pos {
  const r = nextRingWithStories(counts, p.ring, -1);
  return r === -1 ? { ring: p.ring, story: 0 } : { ring: r, story: 0 };
}

/** Progress-bar state for segment `i` of the current ring: 1 = done, 0 = upcoming, 'active' = animating. */
export const segmentState = (i: number, current: number): 1 | 0 | 'active' => (i < current ? 1 : i === current ? 'active' : 0);

/** Tap zones: the left third goes back, the rest goes forward (the Instagram convention). */
export const tapAction = (x: number, width: number): 'prev' | 'next' => (x < width * 0.33 ? 'prev' : 'next');

export const viewerConfig = { slideMs: 6000 };
