// Story clustering: collapse the same story reported by several outlets into one card,
// while remembering who else reported it ("cross-check" in the app).
import { tokens } from './text.js';

function similar(a, b) {
  let inter = 0;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const t of small) if (big.has(t)) inter++;
  if (inter < 3) return false;
  const union = a.size + b.size - inter;
  const jaccard = inter / union;
  const overlap = inter / small.size;
  return jaccard >= 0.55 || (overlap >= 0.8 && inter >= 5);
}

const HOURS_36 = 36 * 3_600_000;

/**
 * Group items by headline similarity. Items must carry {title, sourceName?, publishedAt, id}.
 * `placesOf(item)` (optional) returns the district ids a headline mentions; headlines about different places never merge.
 * Returns clusters as arrays (members), each member list sorted oldest -> newest.
 */
export function clusterItems(items, { placesOf = null } = {}) {
  const toks = items.map((it) => tokens(it.title, it.source?.name));
  const parent = items.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const time = items.map((it) => Date.parse(it.publishedAt));
  // Template headlines ("Heavy rain lashes X, schools shut") are near-identical across places. If BOTH headlines name places and
  // those places are different districts, they are different stories, whatever their wording similarity.
  const places = items.map((it) => (placesOf ? new Set(placesOf(it)) : new Set()));
  const conflict = (a, b) => places[a].size > 0 && places[b].size > 0 && ![...places[a]].some((p) => places[b].has(p));

  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (find(i) === find(j)) continue;
      if (Math.abs(time[i] - time[j]) > HOURS_36) continue;
      if (conflict(i, j)) continue;
      if (similar(toks[i], toks[j])) parent[find(j)] = find(i);
    }
  }
  const groups = new Map();
  items.forEach((it, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(it);
  });
  return [...groups.values()].map((g) => g.sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt)));
}
