import { nextPos, prevPos, nextRing, prevRing, segmentState, tapAction } from '../src/lib/storyViewer';

describe('story viewer navigation (Instagram-style)', () => {
  const counts = [3, 2, 4];
  it('advances story by story inside a ring', () => {
    expect(nextPos({ ring: 0, story: 0 }, counts)).toEqual({ ring: 0, story: 1 });
    expect(nextPos({ ring: 0, story: 1 }, counts)).toEqual({ ring: 0, story: 2 });
  });
  it('after the last story of a ring it moves to the first story of the next ring', () => {
    expect(nextPos({ ring: 0, story: 2 }, counts)).toEqual({ ring: 1, story: 0 });
    expect(nextPos({ ring: 1, story: 1 }, counts)).toEqual({ ring: 2, story: 0 });
  });
  it('finishes (null) after the very last story', () => { expect(nextPos({ ring: 2, story: 3 }, counts)).toBeNull(); });
  it('going back from the first story of a ring lands on the LAST story of the previous ring', () => {
    expect(prevPos({ ring: 1, story: 0 }, counts)).toEqual({ ring: 0, story: 2 });
    expect(prevPos({ ring: 2, story: 0 }, counts)).toEqual({ ring: 1, story: 1 });
  });
  it('cannot go before the very first story', () => { expect(prevPos({ ring: 0, story: 0 }, counts)).toEqual({ ring: 0, story: 0 }); });
  it('skips rings that have no stories', () => {
    expect(nextPos({ ring: 0, story: 2 }, [3, 0, 2])).toEqual({ ring: 2, story: 0 });
    expect(prevPos({ ring: 2, story: 0 }, [3, 0, 2])).toEqual({ ring: 0, story: 2 });
  });
  it('swipe between rings jumps to the first story of the neighbouring ring', () => {
    expect(nextRing({ ring: 0, story: 2 }, counts)).toEqual({ ring: 1, story: 0 });
    expect(nextRing({ ring: 2, story: 1 }, counts)).toBeNull();
    expect(prevRing({ ring: 1, story: 1 }, counts)).toEqual({ ring: 0, story: 0 });
    expect(prevRing({ ring: 0, story: 1 }, counts)).toEqual({ ring: 0, story: 0 });
  });
  it('progress segments: done before, active now, upcoming after', () => {
    expect([0, 1, 2, 3].map((i) => segmentState(i, 2))).toEqual([1, 1, 'active', 0]);
  });
  it('tap zones: left third goes back, the rest goes forward', () => {
    expect(tapAction(10, 400)).toBe('prev');
    expect(tapAction(131, 400)).toBe('prev');
    expect(tapAction(200, 400)).toBe('next');
    expect(tapAction(390, 400)).toBe('next');
  });
});
