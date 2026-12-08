// Source registry. To add a publisher, add ONE entry to DIRECT_FEEDS (see docs/data-sources.md).
//
// `provenance`:
//   'legacy-working'  carried over from v0 of this app, known to have worked
//   'unverified'      URL follows the publisher's documented pattern; run `npm run verify:sources`
//
// The engine tracks per-source health and automatically backs off from failing feeds, so a wrong or
// retired URL costs a few failed requests, never an outage.

export const DIRECT_FEEDS = [
  // ---- Kannada ----
  { id: 'tv9-kn-karnataka', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/karnataka/feed', pool: 'state', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'asianet-suvarna', name: 'Asianet Suvarna News', lang: 'kn', url: 'https://kannada.asianetnews.com/rss', pool: 'state', homepage: 'https://kannada.asianetnews.com', provenance: 'legacy-working' },
  { id: 'oneindia-kn', name: 'Oneindia Kannada', lang: 'kn', url: 'https://kannada.oneindia.com/rss/kannada-news-fb.xml', pool: 'state', homepage: 'https://kannada.oneindia.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-india', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/feed', pool: 'india', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-tech', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/technology/feed', pool: 'india', category: 'tech', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-sports', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/sports/feed', pool: 'india', category: 'sports', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-cinema', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/entertainment/feed', pool: 'india', category: 'cinema', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-business', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/business/feed', pool: 'india', category: 'business', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  { id: 'tv9-kn-health', name: 'TV9 Kannada', lang: 'kn', url: 'https://tv9kannada.com/lifestyle/health/feed', pool: 'india', category: 'health', homepage: 'https://tv9kannada.com', provenance: 'legacy-working' },
  // ---- English ----
  { id: 'thehindu-karnataka', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/news/national/karnataka/feeder/default.rss', pool: 'state', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-bengaluru', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/news/cities/bangalore/feeder/default.rss', pool: 'state', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-mangaluru', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/news/cities/Mangalore/feeder/default.rss', pool: 'state', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-mysuru', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/news/cities/Mysore/feeder/default.rss', pool: 'state', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-india', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/news/national/feeder/default.rss', pool: 'india', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-business', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/business/feeder/default.rss', pool: 'india', category: 'business', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-sport', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/sport/feeder/default.rss', pool: 'india', category: 'sports', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-tech', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/sci-tech/feeder/default.rss', pool: 'india', category: 'tech', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-cinema', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/entertainment/feeder/default.rss', pool: 'india', category: 'cinema', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
  { id: 'thehindu-education', name: 'The Hindu', lang: 'en', url: 'https://www.thehindu.com/education/feeder/default.rss', pool: 'india', category: 'education', homepage: 'https://www.thehindu.com', provenance: 'unverified' },
];

/** Google News topic sections -> our category (null = general). */
export const GOOGLE_TOPICS = [
  { topic: 'NATION', category: null },
  { topic: 'BUSINESS', category: 'business' },
  { topic: 'TECHNOLOGY', category: 'tech' },
  { topic: 'ENTERTAINMENT', category: 'cinema' },
  { topic: 'SPORTS', category: 'sports' },
  { topic: 'HEALTH', category: 'health' },
  { topic: 'SCIENCE', category: 'tech' },
];

const EDITION = {
  en: { hl: 'en-IN', gl: 'IN', ceid: 'IN:en' },
  kn: { hl: 'kn', gl: 'IN', ceid: 'IN:kn' },
};

const q = (terms) => terms.map((t) => `"${t}"`).join(' OR ');

export function googleSearchUrl(base, query, lang) {
  const e = EDITION[lang];
  return `${base}/rss/search?q=${encodeURIComponent(query)}&hl=${e.hl}&gl=${e.gl}&ceid=${e.ceid}`;
}

export function googleTopicUrl(base, topic, lang) {
  const e = EDITION[lang];
  return `${base}/rss/headlines/section/topic/${topic}?hl=${e.hl}&gl=${e.gl}&ceid=${e.ceid}`;
}

/**
 * Build the list of sources for a pool.
 * @param {'district'|'state'|'india'} kind
 */
export function sourcesFor({ kind, lang, districtId, region, googleBase, directEnabled = true, whenDays = 3 }) {
  const when = ` when:${whenDays}d`;
  const out = [];
  const g = (id, name, query, category = null) => out.push({
    id: `gnews-${id}-${lang}`, kind: 'google', name: `Google News (${name})`, lang, category,
    url: googleSearchUrl(googleBase, query + when, lang),
  });

  if (kind === 'district') {
    const { names, towns } = region.searchTerms(districtId, lang);
    if (names.length) g(`${districtId}-name`, districtId, q(names));
    if (towns.length) g(`${districtId}-towns`, `${districtId} towns`, q(towns));
  } else if (kind === 'state') {
    g('karnataka', 'Karnataka', lang === 'kn' ? q(region.stateAliases.kn) : q(region.stateAliases.en));
  } else if (kind === 'india') {
    for (const t of GOOGLE_TOPICS) {
      out.push({
        id: `gnews-topic-${t.topic.toLowerCase()}-${lang}`, kind: 'google', name: `Google News (${t.topic.toLowerCase()})`,
        lang, category: t.category, url: googleTopicUrl(googleBase, t.topic, lang),
      });
    }
  }
  if (directEnabled && kind !== 'district') {
    for (const f of DIRECT_FEEDS) {
      if (f.pool === kind && f.lang === lang) out.push({ ...f, kind: 'direct', category: f.category ?? null });
    }
  }
  return out;
}
