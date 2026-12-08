import type { Lang, Scope } from '../types';
import { districts, divisions, getDistrict } from '../data/regions';
import { translate } from '../i18n';

/** One-line plain-language explanation of what the selected scope shows (so "Local" vs "Region" is never a mystery). */
export function scopeHint(scope: Scope, districtId: string | null, lang: Lang): string {
  const d = getDistrict(districtId);
  const place = d ? (lang === 'kn' ? d.nameKn : d.name) : '';
  if (scope === 'district' && d) return translate(lang, 'scopeHintDistrict', { place });
  if (scope === 'nearby' && d) {
    const div = divisions.find((x) => x.id === d.division);
    const n = districts.filter((x) => x.division === d.division && x.id !== d.id).length;
    return translate(lang, 'scopeHintNearby', { place, n, division: div ? (lang === 'kn' ? div.nameKn : div.name) : '' });
  }
  return translate(lang, scope === 'india' ? 'scopeHintIndia' : 'scopeHintState');
}
