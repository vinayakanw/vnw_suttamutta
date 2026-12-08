// "Must-know" / "Trending" importance score. MIRRORS apps/mobile/src/lib/importance.ts: keep them identical.
// Only signals we can show the reader as reasons: outlet agreement, recency, locality, safety warnings.
const HOUR = 3_600_000;

const ALERT_RE = /\b(red alert|orange alert|yellow alert|flood warning|flood alert|cyclone|landslide|heavy rain(?:s|fall)? (?:warning|alert)|evacuat|waterlogg|lightning|heatwave|heat wave|dam (?:gates?|outflow)|released from)\b|ಎಚ್ಚರಿಕೆ|ರೆಡ್ ಅಲರ್ಟ್|ಆರೆಂಜ್ ಅಲರ್ಟ್|ಯೆಲ್ಲೋ ಅಲರ್ಟ್|ಪ್ರವಾಹ|ಭೂಕುಸಿತ|ಚಂಡಮಾರುತ|ಸ್ಥಳಾಂತರ|ಸಿಡಿಲು/iu;

export const isAlertStory = (s) => s.category === 'weather' && ALERT_RE.test(s.title);
export const isImportant = (s) => s.coverage.count >= 3 || isAlertStory(s);

export function importance(story, now = Date.now(), districtId = null) {
  const ageH = Math.max(0, (now - Date.parse(story.publishedAt)) / HOUR);
  const reasons = [];
  let score = Math.min(story.coverage.count, 8) * 2;
  score += Math.exp(-ageH / 6) * 6;
  if (districtId && story.geo.districtIds.includes(districtId)) { score += 3; reasons.push('local'); }
  else if (story.geo.level === 'district') score += 1;
  if (isAlertStory(story)) { score += 5; reasons.push('alert'); }
  if (story.coverage.count >= 3) reasons.unshift('outlets');
  if (ageH < 1) reasons.push('fresh');
  return { story, score, reasons };
}

export function rankImportant(stories, { now = Date.now(), districtId = null, hours = 24, limit = 10 } = {}) {
  return stories
    .filter((s) => now - Date.parse(s.publishedAt) <= hours * HOUR)
    .map((s) => importance(s, now, districtId))
    .sort((a, b) => b.score - a.score || Date.parse(b.story.publishedAt) - Date.parse(a.story.publishedAt) || a.story.id.localeCompare(b.story.id))
    .slice(0, limit);
}
