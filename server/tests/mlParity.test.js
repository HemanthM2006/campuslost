// Checks that the server computes exactly what the Python trainer computed:
// same features, same probabilities, same text embeddings (within int8 noise).
// Fixtures are written by ml/train_matcher.py into server/ml-model/fixtures.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pairFeatures, embedText, FEATURE_NAMES } from '../src/ml/features.js';
import { createClassifier } from '../src/ml/classifier.js';
import { getEngine, dot } from '../src/ml/engine.js';
import { lostOwnerNotification, tierFor } from '../src/services/matchService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const modelDir = path.resolve(__dirname, '../ml-model');
const hasModel = fs.existsSync(path.join(modelDir, 'fixtures.json'));
const skip = hasModel ? false : 'no trained model in server/ml-model';

const fixtures = hasModel ? JSON.parse(fs.readFileSync(path.join(modelDir, 'fixtures.json'), 'utf8')) : [];
const classifier = hasModel
  ? createClassifier(JSON.parse(fs.readFileSync(path.join(modelDir, 'classifier.json'), 'utf8')))
  : null;

function assertFeatures(actual, expected, label) {
  for (const name of FEATURE_NAMES) {
    assert.equal(actual[name], expected[name], `${label}: feature ${name}`);
  }
}

test('features match the Python trainer exactly', { skip }, () => {
  assert.ok(fixtures.length >= 20);
  fixtures.forEach((fx, i) => {
    const full = pairFeatures(fx.lost, fx.found, fx.emb_cos);
    assertFeatures(full.features, fx.features, `fixture ${i}`);
    const pub = pairFeatures(fx.lost, { ...fx.found, hiddenDetail: '' }, fx.emb_cos);
    assertFeatures(pub.features, fx.public_features, `fixture ${i} (public)`);
  });
});

test('classifier probabilities match the Python trainer', { skip }, () => {
  fixtures.forEach((fx, i) => {
    const full = pairFeatures(fx.lost, fx.found, fx.emb_cos);
    assert.ok(Math.abs(classifier.predict(full.vector) - fx.prob) < 1e-5, `fixture ${i}`);
    const pub = pairFeatures(fx.lost, { ...fx.found, hiddenDetail: '' }, fx.emb_cos);
    assert.ok(Math.abs(classifier.predict(pub.vector) - fx.public_prob) < 1e-5, `fixture ${i} public`);
    const noEmb = pairFeatures(fx.lost, fx.found, null);
    assert.ok(Math.abs(classifier.predict(noEmb.vector) - fx.no_emb_prob) < 1e-5, `fixture ${i} no-emb`);
  });
});

test('ONNX embeddings in Node match the trainer', { skip }, async () => {
  const engine = await getEngine();
  assert.ok(engine, 'engine should load');
  const sample = fixtures.slice(-12);
  const texts = sample.flatMap((fx) => [embedText(fx.lost), embedText(fx.found)]);
  const vecs = await engine.embed(texts);
  assert.ok(vecs, 'embedder should run');
  // The server runs the int8-quantized ONNX file; the trainer measured cosines with
  // the full-precision model. Quantization moves a cosine by ~0.007 typically and
  // up to ~0.04 (about 0-7 score points). A pooling or tokenizer bug moves it by 0.3+.
  const diffs = sample.map((fx, i) => {
    const cos = dot(vecs[2 * i], vecs[2 * i + 1]);
    assert.ok(Math.abs(cos - fx.emb_cos) < 0.06, `fixture ${i}: node ${cos} vs python ${fx.emb_cos}`);
    return Math.abs(cos - fx.emb_cos);
  });
  const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  assert.ok(mean < 0.015, `mean cosine difference ${mean} is above int8 noise`);
});

test('the true pairs in the hand-written set score as confident matches', { skip }, () => {
  // The last fixtures are the hand-written evaluation pairs (all true matches).
  const evalFx = fixtures.slice(60);
  const scores = evalFx.map((fx) => Math.round(fx.public_prob * 100));
  const confident = scores.filter((s) => s >= 65).length;
  assert.ok(confident / scores.length >= 0.6, `only ${confident}/${scores.length} scored >= 65: ${scores}`);
});

test('tiers and owner notification wording', () => {
  assert.equal(tierFor(92), 'very-likely');
  assert.equal(tierFor(70), 'likely');
  assert.equal(tierFor(55), 'possible');

  const lost = { _id: 'L1', reporter: 'U1', title: 'Blue Milton bottle' };
  const found = {
    _id: 'F1',
    title: 'Steel flask',
    zone: 'library',
    date: '2026-11-03T10:00:00.000Z',
    heldAt: 'at-desk',
    isSensitive: false,
    type: 'found',
  };
  const n = lostOwnerNotification(lost, found, { score: 91, tier: 'very-likely' });
  assert.match(n.text, /^Good news: your lost "Blue Milton bottle" has very likely been found \(91% match\)/);
  assert.match(n.text, /Security desk/);
  assert.equal(n.link, '/items/L1');
  assert.match(n.subject, /very likely been found/);

  const up = lostOwnerNotification(lost, { ...found, heldAt: 'with-finder' }, { score: 70, tier: 'likely' }, { upgraded: true });
  assert.match(up.text, /^Stronger match: your lost/);
  assert.match(up.text, /finder has it/);
  assert.ok(n.text.length <= 500);
});
