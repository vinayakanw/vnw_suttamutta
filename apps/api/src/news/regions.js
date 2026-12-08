// Region index: district lookup + precise geo-tagging of text.
//
// Accuracy rules (see docs/accuracy-policy.md):
//  * Latin terms match on word boundaries ("Hassan" must not match "Hassanabad"),
//    Kannada terms match as substrings (Kannada attaches case suffixes: ಬೆಳಗಾವಿಯಲ್ಲಿ = "in Belagavi").
//  * Ambiguous terms (e.g. "Hassan" the person, "Belur" the Bengal math) only count when the text
//    ALSO shows Karnataka context.
//  * The longest match wins: "Bengaluru Rural" is not also tagged "Bengaluru Urban".
import fs from 'node:fs';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isKannada = (s) => /[\u0C80-\u0CFF]/.test(s);

function termRegex(term) {
  // Latin: boundaries via lookarounds that understand Unicode letters; optional possessive handled by lookahead.
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc(term)}(?![\\p{L}\\p{N}])`, 'giu');
}

function findAll(text, lower, term) {
  const spans = [];
  if (isKannada(term)) {
    let i = text.indexOf(term);
    while (i !== -1) { spans.push([i, i + term.length]); i = text.indexOf(term, i + term.length); }
  } else {
    const re = termRegex(term);
    let m;
    while ((m = re.exec(lower))) { spans.push([m.index, m.index + m[0].length]); if (m.index === re.lastIndex) re.lastIndex++; }
  }
  return spans;
}

export function loadRegionFile(path) {
  return buildRegionIndex(JSON.parse(fs.readFileSync(path, 'utf8')));
}

export function buildRegionIndex(region) {
  const byId = new Map(region.districts.map((d) => [d.id, d]));
  const stateTerms = [...region.aliases.en, ...region.aliases.kn];

  // A headquarters name is only a search term for its own district when no OTHER district already
  // claims that word as its name/alias (Bengaluru Rural's HQ is "Bengaluru", which belongs to Bengaluru Urban).
  const claimedBy = new Map();
  for (const d of region.districts) {
    for (const t of [d.name, d.nameKn, ...d.aliases.en, ...d.aliases.kn]) {
      const k = t.toLowerCase();
      if (!claimedBy.has(k)) claimedBy.set(k, new Set());
      claimedBy.get(k).add(d.id);
    }
  }
  const hqTerms = (d) => [d.headquarters.name, d.headquarters.nameKn].filter(Boolean)
    .filter((t) => [...(claimedBy.get(t.toLowerCase()) || [])].every((id) => id === d.id));

  // Compile terms once.
  const compiled = region.districts.map((d) => {
    const strong = [...new Set([...d.aliases.en, ...d.aliases.kn, ...hqTerms(d)])]
      .filter(Boolean).map((t) => ({ term: t, kind: 'district', ambiguous: !!d.ambiguous && !isKannada(t) }));
    const towns = d.towns.flatMap((t) => [
      { term: t.name, kind: 'town', ambiguous: !!t.ambiguous },
      ...(t.nameKn ? [{ term: t.nameKn, kind: 'town', ambiguous: false }] : []),
    ]);
    return { id: d.id, terms: [...strong, ...towns] };
  });

  function tagGeo(...parts) {
    const text = parts.filter(Boolean).join(' \n ');
    if (!text) return { districtIds: [], matchedOn: [], stateMention: false };
    const lower = text.toLowerCase();
    const stateMention = stateTerms.some((t) => findAll(text, lower, isKannada(t) ? t : t.toLowerCase()).length > 0);

    const hits = []; // {districtId, term, kind, start, end, ambiguous}
    for (const c of compiled) {
      for (const t of c.terms) {
        const key = isKannada(t.term) ? t.term : t.term.toLowerCase();
        for (const [start, end] of findAll(text, lower, key)) hits.push({ districtId: c.id, ...t, start, end });
      }
    }
    // Ambiguous hits only count with Karnataka context or a corroborating unambiguous hit in the same district.
    const solid = new Set(hits.filter((h) => !h.ambiguous).map((h) => h.districtId));
    const valid = hits.filter((h) => !h.ambiguous || stateMention || solid.has(h.districtId));

    // Longest-match-wins across different districts.
    const kept = valid.filter((h) => !valid.some((o) =>
      o.districtId !== h.districtId && o.start <= h.start && o.end >= h.end && (o.end - o.start) > (h.end - h.start)));

    const ids = [...new Set(kept.map((h) => h.districtId))];
    const matchedOn = [...new Map(kept.map((h) => [`${h.districtId}:${h.term}`, { districtId: h.districtId, term: h.term, kind: h.kind }])).values()];
    return { districtIds: ids, matchedOn, stateMention };
  }

  /** Resolve user/legacy input ("Hubballi-Dharwad", "Mangaluru (Dakshina Kannada)", "Bangalore") to a district. */
  function findDistrict(input) {
    if (!input) return null;
    const raw = String(input).trim();
    if (byId.has(raw)) return byId.get(raw);
    const lc = raw.toLowerCase();
    const candidates = [lc, ...lc.split(/[()\/,]/).map((s) => s.trim()).filter(Boolean), ...lc.split('-').map((s) => s.trim())];
    for (const cand of candidates) {
      for (const d of region.districts) {
        const names = [d.name, d.nameKn, d.headquarters.name, ...d.aliases.en, ...d.aliases.kn].map((n) => n.toLowerCase());
        if (names.includes(cand)) return d;
      }
    }
    return null;
  }

  function nearbyIds(id) {
    const d = byId.get(id);
    return d ? region.districts.filter((x) => x.division === d.division).map((x) => x.id) : [];
  }

  /** Search terms for building feed queries. */
  function searchTerms(id, lang) {
    const d = byId.get(id);
    if (!d) return { names: [], towns: [] };
    if (lang === 'kn') {
      return {
        names: [...new Set([d.nameKn, ...d.aliases.kn, ...hqTerms(d).filter(isKannada)])].filter(Boolean),
        towns: d.towns.map((t) => t.nameKn).filter(Boolean).slice(0, 8),
      };
    }
    return {
      names: [...new Set([...d.aliases.en.filter((a) => !/^(BBMP|BMTC|Namma Metro)$/i.test(a)), ...hqTerms(d).filter((t) => !isKannada(t))])].filter(Boolean).slice(0, 5),
      towns: d.towns.filter((t) => !t.ambiguous).map((t) => t.name).slice(0, 8),
    };
  }

  return {
    region, byId, districts: region.districts, divisions: region.divisions,
    stateAliases: region.aliases, tagGeo, findDistrict, nearbyIds, searchTerms,
  };
}
