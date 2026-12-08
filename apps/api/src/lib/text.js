// Text utilities: entity decoding, HTML stripping, normalisation, tokenising.
// Deliberately dependency-free and Unicode-aware (Kannada combining marks are preserved).

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  copy: '©', reg: '®', trade: '™', rupee: '₹',
};

/** Decode HTML/XML entities exactly once. */
export function decodeEntities(str) {
  if (!str) return '';
  return String(str).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, body) => {
    if (body[0] === '#') {
      const code = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return ' ';
      try { return String.fromCodePoint(code); } catch { return ' '; }
    }
    const v = NAMED[body.toLowerCase()];
    return v === undefined ? m : v;
  });
}

/** Remove tags (keeping block boundaries as spaces) and decode entities. */
export function htmlToText(html) {
  if (!html) return '';
  const noScripts = String(html).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
  const spaced = noScripts.replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|table|blockquote)\b[^>]*>/gi, ' ');
  const noTags = spaced.replace(/<[^>]*>/g, ' ');
  return decodeEntities(noTags).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Clip to maxLen on a sentence/word boundary, adding an ellipsis only when clipped. */
export function clip(text, maxLen = 280) {
  if (!text || text.length <= maxLen) return text || '';
  const slice = text.slice(0, maxLen);
  const sentence = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('। '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (sentence > maxLen * 0.55) return slice.slice(0, sentence + 1).trim();
  const space = slice.lastIndexOf(' ');
  return (space > maxLen * 0.6 ? slice.slice(0, space) : slice).trim().replace(/[,;:\-–—]$/, '') + '…';
}

const STOP = new Set(('a an the and or of in on at to for from by with as is are was were be been it its this that these those ' +
  'after before over into amid says said say new news latest today live update updates will has have had not but').split(' '));

/** Lower-case, drop a trailing " - Source" and punctuation. */
export function normalizeTitle(title, sourceName = '') {
  let t = String(title || '').toLowerCase();
  if (sourceName) {
    const s = sourceName.toLowerCase().trim();
    for (const sep of [' - ', ' | ', ' – ', ' — ']) {
      if (t.endsWith(sep + s)) { t = t.slice(0, -(sep + s).length); break; }
    }
  }
  return t.replace(/[^\p{L}\p{N}\p{M}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function tokens(title, sourceName = '') {
  const out = new Set();
  for (const w of normalizeTitle(title, sourceName).split(' ')) {
    if (w.length >= 2 && !STOP.has(w)) out.add(w);
  }
  return out;
}

/** Fraction of letters that are Kannada script. */
export function kannadaRatio(text) {
  if (!text) return 0;
  let kn = 0, letters = 0;
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) { letters++; if (ch >= '\u0C80' && ch <= '\u0CFF') kn++; }
  }
  return letters ? kn / letters : 0;
}

export function detectLang(text, fallback = 'en') {
  if (!text) return fallback;
  return kannadaRatio(text) > 0.3 ? 'kn' : 'en';
}

export function slug(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'unknown';
}
