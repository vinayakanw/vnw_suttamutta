#!/usr/bin/env node
// The app bundles a copy of the topic list for offline use. The server (classify.js) is the single source of truth:
// fail if they ever disagree, so labels can never drift between what the server tags and what the app shows.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from '../apps/api/src/news/classify.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'apps/mobile/src/lib/categories.ts'), 'utf8');
const app = [...src.matchAll(/\{\s*id:\s*'(\w+)',\s*en:\s*'([^']+)',\s*kn:\s*'([^']+)'/g)].map((m) => ({ id: m[1], en: m[2], kn: m[3] }));
const server = CATEGORIES.map(({ id, en, kn }) => ({ id, en, kn }));
const problems = [];
if (JSON.stringify(app) !== JSON.stringify(server)) {
  const ids = new Set([...app, ...server].map((c) => c.id));
  for (const id of ids) {
    const a = app.find((c) => c.id === id), s = server.find((c) => c.id === id);
    if (!a) problems.push(`missing in app: ${id}`); else if (!s) problems.push(`missing on server: ${id}`);
    else if (a.en !== s.en || a.kn !== s.kn) problems.push(`label mismatch for ${id}: app "${a.en}/${a.kn}" vs server "${s.en}/${s.kn}"`);
  }
  if (!problems.length) problems.push('topic order differs between app and server');
}
if (problems.length) { console.error('Topic list drift:\n' + problems.join('\n')); process.exit(1); }
console.log(`topic list identical in app and server (${server.length} topics)`);
