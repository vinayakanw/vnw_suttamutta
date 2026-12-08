import { AUTH_FRAME, coverRect } from '../src/lib/frame';
import { escapeAttr, isPlayable, videoSource, youtubeEmbedUrl } from '../src/lib/video';

describe('sign-in window placement (cover-fit geometry)', () => {
  it('keeps the form window fully on screen for common phone and tablet sizes', () => {
    for (const [w, h] of [[390, 844], [360, 800], [412, 915], [375, 667], [430, 932], [520, 1000], [520, 700]]) {
      const r = coverRect(AUTH_FRAME, w, h)!;
      expect(r === null).toBe(false);
      expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h).toBe(true);
    }
  });
  it('the window is roughly centred horizontally', () => {
    const r = coverRect(AUTH_FRAME, 390, 844)!;
    expect(Math.abs(r.x + r.w / 2 - 195) < 25).toBe(true);
  });
  it('falls back (null) instead of placing a form off-screen on extreme aspect ratios', () => {
    expect(coverRect(AUTH_FRAME, 1400, 600)).toBeNull();
    expect(coverRect(AUTH_FRAME, 0, 800)).toBeNull();
  });
});

describe('video: safe sources for the WebView', () => {
  const file = { type: 'file' as const, url: 'https://cdn.pub.test/clip.mp4' };
  it('accepts https files and valid YouTube ids only', () => {
    expect(isPlayable(file)).toBe(true);
    expect(isPlayable({ type: 'youtube', url: 'x', id: 'dQw4w9WgXcQ' })).toBe(true);
    expect(isPlayable({ type: 'file', url: 'http://cdn.pub.test/clip.mp4' })).toBe(false);
    expect(isPlayable({ type: 'file', url: 'https://cdn.pub.test/page.html' })).toBe(false);
    expect(isPlayable({ type: 'youtube', url: 'x', id: 'short' })).toBe(false);
    expect(isPlayable({ type: 'youtube', url: 'x', id: '"><script>alert(1)<' })).toBe(false);
    expect(isPlayable(null)).toBe(false);
    expect(isPlayable(undefined)).toBe(false);
  });
  it('escapes the URL so a hostile feed cannot inject HTML', () => {
    expect(escapeAttr('a"b<c>&\'')).toBe('a&quot;b&lt;c&gt;&amp;&#39;');
    const evil = { type: 'file' as const, url: 'https://x.test/a.mp4?q="><script>alert(1)</script>' };
    const src = videoSource(evil, true) as { html: string };
    expect(src.html.includes('<script>')).toBe(false);
    expect(src.html.includes('&quot;&gt;&lt;script&gt;')).toBe(true);
  });
  it('mutes by default and un-mutes on request; youtube uses the privacy-friendly embed', () => {
    expect((videoSource(file, true) as { html: string }).html.includes(' muted')).toBe(true);
    expect((videoSource(file, false) as { html: string }).html.includes(' muted')).toBe(false);
    const yt = videoSource({ type: 'youtube', url: 'x', id: 'dQw4w9WgXcQ' }, true) as { uri: string };
    expect(yt.uri).toBe(youtubeEmbedUrl('dQw4w9WgXcQ', true));
    expect(yt.uri.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe(true);
  });
  it('returns null for anything unsafe', () => { expect(videoSource({ type: 'file', url: 'javascript:alert(1)' }, true)).toBeNull(); });
});
