// Pair features for the learned matcher.
//
// IMPORTANT: ml/train_matcher.py re-implements every function in this file so the
// model is trained on exactly the numbers the server computes. If you change a
// feature here, change it there too, re-train, and run `npm test` (the parity
// test compares both implementations on fixtures written by the trainer).

import { campus as defaultCampus } from '../config/campus.js';
import { tokenize, cosineSimilarity, tokenIntersection } from '../utils/text.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_HOPS = 4;

// Colour words -> colour family. A word maps to itself when it is its own family.
export const COLOR_FAMILIES = {
  black: 'black',
  white: 'white',
  cream: 'white',
  ivory: 'white',
  offwhite: 'white',
  gray: 'gray',
  silver: 'gray',
  ash: 'gray',
  charcoal: 'gray',
  blue: 'blue',
  navy: 'blue',
  sky: 'blue',
  teal: 'blue',
  turquoise: 'blue',
  cyan: 'blue',
  aqua: 'blue',
  red: 'red',
  maroon: 'red',
  crimson: 'red',
  wine: 'red',
  burgundy: 'red',
  pink: 'pink',
  rose: 'pink',
  magenta: 'pink',
  peach: 'pink',
  green: 'green',
  olive: 'green',
  mint: 'green',
  lime: 'green',
  yellow: 'yellow',
  mustard: 'yellow',
  orange: 'orange',
  purple: 'purple',
  violet: 'purple',
  lavender: 'purple',
  brown: 'brown',
  tan: 'brown',
  beige: 'brown',
  khaki: 'brown',
  golden: 'gold',
  gold: 'gold',
  transparent: 'transparent',
  clear: 'transparent',
};

export const FEATURE_NAMES = [
  'emb_cos',
  'tok_cos',
  'tok_jaccard',
  'shared_ident',
  'hidden_overlap',
  'hidden_ident',
  'has_hidden',
  'color_match',
  'color_conflict',
  'brand_match',
  'brand_conflict',
  'same_zone',
  'same_floor',
  'floor_conflict',
  'zone_hops',
  'any_other_zone',
  'loc_detail_overlap',
  'delta_days',
  'min_tokens',
  'is_sensitive',
];

/** Text that is embedded for an item. Keep identical to embed_text() in the trainer. */
export function embedText(item) {
  return [item.title, item.description, item.color, item.brand]
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .join('. ');
}

function publicTokens(item) {
  return tokenize([item.title, item.description, item.color, item.brand].filter(Boolean).join(' '));
}

const ORDINAL_RE = /^\d+(st|nd|rd|th)$/;
const TIME_RE = /^\d{1,2}(am|pm)$/;

/** Tokens that look like identifiers: serials, USNs, last digits, model numbers. */
export function identifierTokens(tokens) {
  const out = new Set();
  for (const t of tokens) {
    if (t.length < 3) continue;
    if (!/\d/.test(t)) continue;
    if (ORDINAL_RE.test(t) || TIME_RE.test(t)) continue;
    out.add(t);
  }
  return out;
}

function colorSet(item) {
  const fromField = tokenize(item.color || '');
  const source = fromField.length ? fromField : tokenize(`${item.title || ''} ${item.description || ''}`);
  const words = new Set();
  for (const t of source) {
    if (Object.prototype.hasOwnProperty.call(COLOR_FAMILIES, t)) words.add(t);
  }
  return words;
}

export function colorFeatures(lost, found) {
  const a = colorSet(lost);
  const b = colorSet(found);
  if (!a.size || !b.size) return { color_match: 0, color_conflict: 0 };
  for (const w of a) {
    if (b.has(w)) return { color_match: 1, color_conflict: 0 };
  }
  const famA = new Set([...a].map((w) => COLOR_FAMILIES[w]));
  for (const w of b) {
    if (famA.has(COLOR_FAMILIES[w])) return { color_match: 0.5, color_conflict: 0 };
  }
  return { color_match: 0, color_conflict: 1 };
}

function normBrand(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost));
    }
    prev = cur;
  }
  return prev[b.length];
}

function brandsAgree(a, b) {
  if (a === b) return true;
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return true;
  if (Math.min(a.length, b.length) >= 5 && levenshtein(a, b) <= 1) return true;
  return false;
}

export function brandFeatures(lost, found, lostTokens, foundTokens) {
  const a = normBrand(lost.brand);
  const b = normBrand(found.brand);
  if (a && b) {
    return brandsAgree(a, b)
      ? { brand_match: 1, brand_conflict: 0 }
      : { brand_match: 0, brand_conflict: 1 };
  }
  // Only one side filled the brand field: look for it in the other side's words.
  const brand = a || b;
  const otherTokens = a ? foundTokens : lostTokens;
  if (brand && otherTokens.some((t) => brandsAgree(brand, normBrand(t)))) {
    return { brand_match: 0.5, brand_conflict: 0 };
  }
  return { brand_match: 0, brand_conflict: 0 };
}

export function zoneHops(a, b, campus = defaultCampus) {
  if (!a || !b || a === 'other' || b === 'other') return MAX_HOPS;
  if (a === b) return 0;
  const seen = new Set([a]);
  let frontier = [a];
  for (let hops = 1; hops < MAX_HOPS; hops += 1) {
    const next = [];
    for (const z of frontier) {
      for (const cand of campus.ZONES) {
        if (seen.has(cand.id)) continue;
        if (campus.isAdjacent(z, cand.id)) {
          if (cand.id === b) return hops;
          seen.add(cand.id);
          next.push(cand.id);
        }
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  return MAX_HOPS;
}

function jaccard(a, b) {
  const sa = new Set(a);
  const sb = new Set(b);
  if (!sa.size && !sb.size) return 0;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter += 1;
  return inter / (sa.size + sb.size - inter);
}

function round4(x) {
  return Math.round(x * 10000) / 10000;
}

/**
 * Compute the model's feature vector for a (lost, found) pair.
 * `embCos` is the cosine similarity of the two item embeddings, or null when the
 * embedding model is unavailable (the classifier then treats it as missing).
 */
export function pairFeatures(lost, found, embCos = null, campus = defaultCampus) {
  const lostTokens = publicTokens(lost);
  const foundTokens = publicTokens(found);

  const lostIdents = identifierTokens(lostTokens);
  const foundIdents = identifierTokens(foundTokens);
  let sharedIdent = 0;
  for (const t of lostIdents) if (foundIdents.has(t)) sharedIdent += 1;

  const hiddenTokens = tokenize(found.hiddenDetail || '');
  const hiddenSet = new Set(hiddenTokens);
  const lostSet = new Set(lostTokens);
  let hiddenHits = 0;
  for (const t of hiddenSet) if (lostSet.has(t)) hiddenHits += 1;
  let hiddenIdent = 0;
  for (const t of identifierTokens(hiddenTokens)) if (lostIdents.has(t)) hiddenIdent += 1;

  const lostDate = new Date(lost.date).getTime();
  const foundDate = new Date(found.date).getTime();
  const deltaDays = Math.max(-3, Math.min(30, (foundDate - lostDate) / MS_PER_DAY));

  const sameZone = lost.zone && lost.zone === found.zone && lost.zone !== 'other' ? 1 : 0;
  const bothFloors = Boolean(lost.floor && found.floor);

  const f = {
    emb_cos: embCos === null || embCos === undefined ? null : round4(embCos),
    tok_cos: round4(cosineSimilarity(lostTokens, foundTokens)),
    tok_jaccard: round4(jaccard(lostTokens, foundTokens)),
    shared_ident: Math.min(3, sharedIdent),
    hidden_overlap: hiddenSet.size ? round4(hiddenHits / hiddenSet.size) : 0,
    hidden_ident: Math.min(3, hiddenIdent),
    has_hidden: hiddenSet.size ? 1 : 0,
    ...colorFeatures(lost, found),
    ...brandFeatures(lost, found, lostTokens, foundTokens),
    same_zone: sameZone,
    same_floor: sameZone && bothFloors && lost.floor === found.floor ? 1 : 0,
    floor_conflict: sameZone && bothFloors && lost.floor !== found.floor ? 1 : 0,
    zone_hops: zoneHops(lost.zone, found.zone, campus),
    any_other_zone: lost.zone === 'other' || found.zone === 'other' ? 1 : 0,
    loc_detail_overlap: round4(
      jaccard(tokenize(lost.locationDetail || ''), tokenize(found.locationDetail || ''))
    ),
    delta_days: round4(deltaDays),
    min_tokens: Math.min(30, lostTokens.length, foundTokens.length),
    is_sensitive: campus.getCategory(found.category)?.sensitive ? 1 : 0,
  };

  return {
    features: f,
    vector: FEATURE_NAMES.map((n) => f[n]),
    sharedWords: tokenIntersection(lostTokens, foundTokens),
  };
}
