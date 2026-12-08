import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tokensPath = path.resolve(__dirname, '../client/src/styles/tokens.css');
const css = fs.readFileSync(tokensPath, 'utf8');

const tokens = {};
for (const match of css.matchAll(/--([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
  tokens[`--${match[1]}`] = match[2].toUpperCase();
}

function linearize(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(hexA, hexB) {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const pairs = [
  ['--ink', '--bg', 'Primary text on page background'],
  ['--ink-2', '--bg', 'Secondary text on page background'],
  ['--navy-ink', '--navy-900', 'Primary white text on navy-900 hero/footer'],
  ['--navy-ink-2', '--navy-900', 'Secondary text on navy-900 hero/footer'],
  ['--navy-ink', '--navy-800', 'Primary white text on navy-800 panel'],
  ['--navy-ink-2', '--navy-800', 'Secondary text on navy-800 panel'],
  ['--ink', '--surface', 'Primary text on surface'],
  ['--ink-2', '--surface', 'Secondary text on surface'],
  ['--ink', '--card-surface', 'Primary text on white card surface'],
  ['--ink-2', '--card-surface', 'Secondary text on white card surface'],
  ['--matched', '--card-surface', 'Matched label on white card surface'],
  ['--tint-slate-ink', '--card-surface', 'Photo hidden badge text on white card surface'],
  ['--tint-slate-ink', '--tint-slate', 'Lock icon on slate sensitive tint'],
  ['--tint-blue-ink', '--tint-blue', 'Category icon on blue tint'],
  ['--tint-teal-ink', '--tint-teal', 'Category icon on teal tint'],
  ['--tint-amber-ink', '--tint-amber', 'Category icon on amber tint'],
  ['--tint-amber-ink', '--card-surface', 'Aging badge text on white card surface'],
  ['--ink', '--tint-amber', 'Primary text on aging desk row highlight'],
  ['--tint-sage-ink', '--tint-sage', 'Category icon on sage tint'],
  ['--ink', '--surface-hover', 'Primary text on surface hover'],
  ['--ink-2', '--surface-hover', 'Secondary text on surface hover'],
  ['--ink-2', '--tile-bg', 'Icon color on 56px tile background'],
  ['--accent', '--bg', 'Accent link hover on page background'],
  ['--accent', '--surface', 'Edit button / accent link on secondary surface'],
  ['--accent', '--card-surface', 'Accent link hover on white card surface'],
  ['--accent-ink', '--accent', 'Button text and Lost card chip text on brand orange'],
  ['--accent-ink', '--accent-hover', 'Button text on accent hover'],
  ['--accent-ink', '--found', 'Found card chip text on green fill'],
  ['--accent-ink', '--ink', 'Active control text on ink'],
  ['--lost', '--bg', 'Lost status on page background'],
  ['--lost', '--surface', 'Lost status/error on surface'],
  ['--lost', '--lost-tint', 'Lost pill text on lost tint fill'],
  ['--found', '--bg', 'Found status on page background'],
  ['--found', '--surface', 'Found status on surface'],
  ['--found', '--found-tint', 'Found pill text on found tint fill'],
  ['--matched', '--bg', 'Matched status on page background'],
  ['--matched', '--surface', 'Matched status on surface'],
  ['--pending', '--bg', 'Pending status on page background'],
  ['--pending', '--surface', 'Pending status on surface'],
  ['--returned', '--bg', 'Returned status on page background'],
  ['--returned', '--surface', 'Returned status on surface'],
];

let failed = 0;
for (const [fg, bg, desc] of pairs) {
  const fgHex = tokens[fg];
  const bgHex = tokens[bg];
  if (!fgHex || !bgHex) {
    console.error(`Missing token: ${fg} or ${bg}`);
    failed += 1;
    continue;
  }
  const ratio = contrastRatio(fgHex, bgHex);
  const ok = ratio >= 4.5;
  if (!ok) failed += 1;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} ${ratio.toFixed(2)}:1  ${fg} (${fgHex}) on ${bg} (${bgHex}) - ${desc}`
  );
}

if (failed > 0) {
  console.error(`\n${failed} contrast check(s) below 4.5:1`);
  process.exit(1);
}
console.log(`\nAll ${pairs.length} pairs meet WCAG AA (>= 4.5:1).`);
