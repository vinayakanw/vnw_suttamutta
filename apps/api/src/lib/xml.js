// Tolerant RSS 2.0 / Atom parser. Feeds in the wild are messy, so this is regex-based
// and defensive on purpose: a malformed item is skipped, never a crash.
import { decodeEntities, htmlToText } from './text.js';

const CDATA = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/;

/** Return raw inner markup of the first <name>...</name>, or null. */
function rawTag(xml, name) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i');
  const m = xml.match(re);
  return m ? m[1] : null;
}

/** Plain text of a raw field (CDATA unwrapped, entities decoded, tags stripped). */
function textOf(raw) {
  if (raw == null) return '';
  const cd = raw.match(CDATA);
  return cd ? htmlToText(cd[1]) : htmlToText(decodeEntities(raw));
}

/** The HTML source of a field (CDATA unwrapped / entities decoded once) without stripping. */
export function htmlOf(raw) {
  if (raw == null) return '';
  const cd = raw.match(CDATA);
  return cd ? cd[1] : decodeEntities(raw);
}

function attr(tagMarkup, name) {
  const m = tagMarkup.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return m ? decodeEntities(m[2] ?? m[3]) : null;
}

function safeUrl(u) {
  if (!u) return null;
  let s = decodeEntities(String(u).trim());
  if (s.startsWith('//')) s = 'https:' + s;
  try {
    const url = new URL(s);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch { return null; }
}

const TZ = { IST: '+0530', EST: '-0500', EDT: '-0400', CST: '-0600', CDT: '-0500', PST: '-0800', PDT: '-0700' };

/** Parse RSS/Atom dates; returns an ISO string or null. Never invents a date. */
export function parseDate(s) {
  if (!s) return null;
  let v = String(s).trim();
  v = v.replace(/\s([A-Z]{3})$/, (m, z) => (TZ[z] ? ' ' + TZ[z] : m));
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

function firstImage(itemXml, descHtml) {
  const media = itemXml.match(/<media:(?:content|thumbnail)\b[^>]*>/gi) || [];
  for (const tag of media) {
    const type = attr(tag, 'type') || '';
    const medium = attr(tag, 'medium') || '';
    const url = safeUrl(attr(tag, 'url'));
    if (url && (!type || type.startsWith('image')) && (!medium || medium === 'image')) return url;
  }
  const enc = itemXml.match(/<enclosure\b[^>]*>/i);
  if (enc) {
    const type = attr(enc[0], 'type') || '';
    const url = safeUrl(attr(enc[0], 'url'));
    if (url && (type.startsWith('image') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url))) return url;
  }
  const encoded = rawTag(itemXml, 'content:encoded');
  for (const html of [descHtml, encoded ? htmlOf(encoded) : '']) {
    const img = html && html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
    if (img) { const u = safeUrl(img[1]); if (u && !/(pixel|tracking|1x1|spacer)/i.test(u)) return u; }
  }
  return null;
}

const VIDEO_FILE = /\.(?:mp4|m4v|webm|mov)(?:\?|#|$)/i;
const YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^"'<>\s]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/;

/**
 * A playable video the PUBLISHER attached to the story: a direct file (mp4/webm/m4v/mov over https) or a YouTube link.
 * We never fabricate or guess: no video information in the feed means `null`. HLS (.m3u8) is skipped because Android WebViews cannot play it.
 */
export function findVideo(block, descHtml = '', link = '') {
  const tags = [...(block.match(/<media:content\b[^>]*>/gi) || []), ...(block.match(/<enclosure\b[^>]*>/gi) || [])];
  for (const tag of tags) {
    const type = (attr(tag, 'type') || '').toLowerCase();
    const medium = (attr(tag, 'medium') || '').toLowerCase();
    const url = safeUrl(attr(tag, 'url'));
    if (!url || !url.startsWith('https://')) continue;
    const yt = url.match(YOUTUBE);
    if (yt) return { type: 'youtube', id: yt[1], url: `https://www.youtube.com/watch?v=${yt[1]}` };
    if ((type.startsWith('video/') || medium === 'video' || VIDEO_FILE.test(url)) && VIDEO_FILE.test(url) && !/mpegurl/i.test(type)) return { type: 'file', url };
  }
  const encoded = rawTag(block, 'content:encoded');
  for (const text of [link, descHtml, encoded ? htmlOf(encoded) : '']) {
    const m = text && text.match(YOUTUBE);
    if (m) return { type: 'youtube', id: m[1], url: `https://www.youtube.com/watch?v=${m[1]}` };
  }
  return null;
}

/** Related coverage embedded by Google News: <ol><li><a href>Title</a> <font>Source</font></li>… */
export function parseGoogleCluster(descHtml) {
  if (!descHtml || !/<li\b/i.test(descHtml)) return [];
  const out = [];
  const re = /<li\b[^>]*>\s*<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>(?:\s|&nbsp;|\u00a0)*(?:<font\b[^>]*>([\s\S]*?)<\/font>)?/gi;
  let m;
  while ((m = re.exec(descHtml))) {
    const url = safeUrl(m[1]);
    const title = htmlToText(m[2]);
    const source = htmlToText(m[3] || '');
    if (url && title) out.push({ url, title, source });
  }
  return out;
}

/**
 * Parse a feed document into plain entries. Entries without title+link are skipped.
 * @returns {Array<{title,link,guid,publishedAt,description,descriptionHtml,image,sourceName,sourceUrl,related}>}
 */
export function parseFeed(xml) {
  if (!xml || typeof xml !== 'string') return [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi) || [];
  const entries = [];
  for (const block of blocks) {
    try {
      const title = textOf(rawTag(block, 'title'));
      let link = textOf(rawTag(block, 'link'));
      if (!link) {
        const lt = block.match(/<link\b[^>]*>/gi) || [];
        const alt = lt.find((t) => !/rel\s*=\s*["'](?!alternate)/i.test(t)) || lt[0];
        link = alt ? attr(alt, 'href') || '' : '';
      }
      link = safeUrl(link);
      if (!title || !link) continue;

      const descRaw = rawTag(block, 'description') ?? rawTag(block, 'summary') ?? rawTag(block, 'content');
      const descriptionHtml = htmlOf(descRaw);
      const guid = textOf(rawTag(block, 'guid')) || textOf(rawTag(block, 'id')) || link;
      const publishedAt = parseDate(
        textOf(rawTag(block, 'pubDate') ?? rawTag(block, 'published') ?? rawTag(block, 'dc:date') ?? rawTag(block, 'updated')),
      );
      const srcTag = block.match(/<source\b([^>]*)>([\s\S]*?)<\/source>/i);

      entries.push({
        title, link, guid, publishedAt,
        description: htmlToText(descriptionHtml),
        descriptionHtml,
        image: firstImage(block, descriptionHtml),
        video: findVideo(block, descriptionHtml, link),
        sourceName: srcTag ? textOf(srcTag[2]) : '',
        sourceUrl: srcTag ? safeUrl(attr('<s ' + srcTag[1] + '>', 'url')) : null,
        related: parseGoogleCluster(descriptionHtml),
      });
    } catch { /* skip malformed item */ }
  }
  return entries;
}
