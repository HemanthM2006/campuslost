// Writes ml/shared_spec.json: the tokenizer rules, campus map and feature list that
// the Python trainer (ml/train_matcher.py) must share with the server.
// Run from the repo root: node server/scripts/exportMlSpec.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CATEGORIES, FLOORS, ZONES, isAdjacent } from '../src/config/campus.js';
import { STOPWORDS, SYNONYMS } from '../src/utils/text.js';
import { COLOR_FAMILIES, FEATURE_NAMES } from '../src/ml/features.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(__dirname, '../../ml/shared_spec.json');

const spec = {
  stopwords: [...STOPWORDS],
  synonyms: Object.fromEntries(SYNONYMS),
  color_families: COLOR_FAMILIES,
  feature_names: FEATURE_NAMES,
  categories: CATEGORIES,
  floors: FLOORS.map((f) => f.id),
  zones: ZONES.map((z) => ({
    id: z.id,
    label: z.label,
    indoor: z.indoor,
    // Symmetric adjacency, exactly as campus.isAdjacent() sees it.
    adjacent: ZONES.filter((o) => isAdjacent(z.id, o.id)).map((o) => o.id),
  })),
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
console.log(`Wrote ${out}`);
