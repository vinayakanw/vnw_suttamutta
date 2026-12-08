#!/usr/bin/env node
// Structural validation for region files (see data/regions/README.md). Fails with a readable list of problems.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'data/regions');
const errors = [];
const err = (file, msg) => errors.push(`${file}: ${msg}`);
const kn = (s) => /[\u0C80-\u0CFF]/.test(s);

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.includes('schema'))) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  for (const k of ['id', 'name', 'aliases', 'divisions', 'districts']) if (!r[k]) err(file, `missing "${k}"`);
  const divs = new Set((r.divisions || []).map((d) => d.id));
  const ids = new Set();
  for (const d of r.districts || []) {
    if (!/^[a-z0-9-]+$/.test(d.id)) err(file, `bad district id "${d.id}" (lowercase, digits, hyphens)`);
    if (ids.has(d.id)) err(file, `duplicate district id "${d.id}"`);
    ids.add(d.id);
    if (!divs.has(d.division)) err(file, `${d.id}: unknown division "${d.division}"`);
    if (!d.nameKn || !kn(d.nameKn)) err(file, `${d.id}: nameKn must be Kannada script`);
    if (!d.aliases?.en?.includes(d.name)) err(file, `${d.id}: aliases.en must include the English name`);
    if (!Array.isArray(d.towns) || d.towns.length < 3) err(file, `${d.id}: list at least 3 towns/taluks`);
    for (const t of d.towns || []) if (t.nameKn && !kn(t.nameKn)) err(file, `${d.id}/${t.name}: nameKn is not Kannada script`);
  }
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('region data valid');
