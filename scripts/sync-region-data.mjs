#!/usr/bin/env node
// data/regions/*.json is the single source of truth. The mobile app bundles a copy so the
// district picker works instantly and offline. `--check` (used in CI) fails if the copy drifts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'data/regions/karnataka.json');
const dst = path.join(root, 'apps/mobile/src/data/karnataka.json');
const check = process.argv.includes('--check');

const a = fs.readFileSync(src, 'utf8');
const b = fs.existsSync(dst) ? fs.readFileSync(dst, 'utf8') : null;
if (a === b) { console.log('region data is in sync'); process.exit(0); }
if (check) { console.error('apps/mobile/src/data/karnataka.json is out of date. Run: npm run sync:data'); process.exit(1); }
fs.writeFileSync(dst, a);
console.log('synced region data to apps/mobile/src/data/karnataka.json');
