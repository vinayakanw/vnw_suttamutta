#!/usr/bin/env node
// Guard against hard-coded content. The app and API must never contain made-up stories, placeholder outlets or
// stray URLs: every story, time, count and place comes from live feeds or the reference data files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = ['apps/mobile/src', 'apps/mobile/app', 'apps/api/src'];
const skip = [/i18n\/index\.ts$/, /data\/karnataka\.json$/, /lib\/categories\.ts$/, /news\/classify\.js$/, /news\/sources\.js$/, /theme\/tokens\.ts$/];

const RULES = [
  [/lorem ipsum|dummy (?:article|story|news|data|content)|placeholder (?:article|story|news)|fake (?:news|article|story)/i, 'placeholder or fake content'],
  [/\b(?:Sample|Demo|Example)\s+(?:Herald|Gazette|Times|News|Daily)\b/, 'made-up outlet name'],
  [/example\.(?:com|org|test)/i, 'example domain'],
  [/publishedAt:\s*['"`]\d{4}-/, 'hard-coded publish date'],
  [/\btitle:\s*['"`][A-Z][^'"`]{25,}['"`]\s*,\s*(?:summary|url|source)/, 'hard-coded story headline'],
  [/https?:\/\/(?!\*|localhost|github\.com\/OWNER|news\.google\.com|www\.youtube-nocookie\.com|www\.youtube\.com|exp\.host|www\.thehindu\.com|tv9kannada\.com|kannada\.asianetnews\.com|kannada\.oneindia\.com|www\.contributor-covenant|json-schema|127\.0\.0\.1)[^\s'"`)]+/i, 'unexpected hard-coded URL'],
];

const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) files.push(p); } };
for (const d of dirs) walk(path.join(root, d));

const hits = [];
for (const f of files) {
  const rel = path.relative(root, f).replace(/\\/g, '/');
  if (skip.some((r) => r.test(rel))) continue;
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comments are documentation, not content
    for (const [re, why] of RULES) if (re.test(line)) hits.push(`${rel}:${i + 1}  ${why}\n    ${line.trim().slice(0, 140)}`);
  });
}
if (hits.length) { console.error(`Hard-coded content found (${hits.length}):\n` + hits.join('\n')); process.exit(1); }
console.log(`no hard-coded stories, outlets, dates or URLs in ${files.length} source files`);
