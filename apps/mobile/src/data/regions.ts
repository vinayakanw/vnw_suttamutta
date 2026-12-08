// Bundled copy of data/regions/karnataka.json so the district picker works instantly and fully offline.
// The JSON is synced from the repo root by `npm run sync:data` (CI fails if it drifts).
import raw from './karnataka.json';
import type { District, Division } from '../types';

export const divisions = raw.divisions as Division[];
export const districts = raw.districts as unknown as District[];

const byId = new Map(districts.map((d) => [d.id, d]));
export const getDistrict = (id: string | null | undefined): District | null => (id ? byId.get(id) ?? null : null);

export function districtName(d: District | null, lang: 'en' | 'kn'): string {
  return d ? (lang === 'kn' ? d.nameKn : d.name) : lang === 'kn' ? 'ಕರ್ನಾಟಕ' : 'Karnataka';
}

export function districtsByDivision() {
  return divisions.map((v) => ({ division: v, districts: districts.filter((d) => d.division === v.id) }));
}
