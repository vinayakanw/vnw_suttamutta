// Safe playback of publisher-supplied video inside a WebView. The URL comes from a third-party feed, so it is validated
// (https only, known file types, strict YouTube id) and escaped before it is ever placed into HTML.
import type { StoryVideo } from '../types';

export const escapeAttr = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function isPlayable(v: StoryVideo | null | undefined): v is StoryVideo {
  if (!v || typeof v !== 'object') return false;
  if (v.type === 'youtube') return /^[A-Za-z0-9_-]{11}$/.test(v.id ?? '');
  if (v.type === 'file') return typeof v.url === 'string' && /^https:\/\//.test(v.url) && /\.(?:mp4|m4v|webm|mov)(?:\?|#|$)/i.test(v.url);
  return false;
}

export const youtubeEmbedUrl = (id: string, muted: boolean): string =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=${muted ? 1 : 0}&loop=1&playlist=${id}&controls=0&playsinline=1&modestbranding=1&rel=0&enablejsapi=1`;

export type VideoSource = { uri: string } | { html: string };

/** What to hand to the WebView, or null if the video is not safe/playable. */
export function videoSource(v: StoryVideo | null | undefined, muted: boolean): VideoSource | null {
  if (!isPlayable(v)) return null;
  if (v.type === 'youtube') return { uri: youtubeEmbedUrl(v.id as string, muted) };
  return {
    html: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video{width:100%;height:100%;object-fit:contain}</style>` +
      `<video src="${escapeAttr(v.url)}" autoplay loop playsinline webkit-playsinline ${muted ? 'muted' : ''}></video>`,
  };
}
