// Learned match engine: int8 ONNX text embedder + gradient-boosted classifier, both
// running inside this Node process (no external AI service, no GPU needed).
//
// Model files live in server/ml-model/ (produced by ml/train_matcher.py on Kaggle).
// If they are missing or fail to load, callers fall back to the rule-based scorer.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { createClassifier } from './classifier.js';
import { embedText } from './features.js';

const MODEL_DIR = env.ML_MODEL_DIR;

let enginePromise = null;
let extractorPromise = null;

function readJson(file) {
  return JSON.parse(fs.readFileSync(path.join(MODEL_DIR, file), 'utf8'));
}

async function loadExtractor() {
  const { pipeline, env: hf } = await import('@huggingface/transformers');
  hf.allowRemoteModels = false;
  hf.allowLocalModels = true;
  hf.localModelPath = MODEL_DIR;
  hf.cacheDir = path.join(MODEL_DIR, '.cache');
  return pipeline('feature-extraction', 'embedder', {
    dtype: 'q8',
    session_options: { intraOpNumThreads: env.ML_THREADS, interOpNumThreads: 1 },
  });
}

/**
 * Loads the engine once. Resolves to null when the learned engine is disabled or
 * its files are unavailable, so callers can fall back to rules.
 */
export function getEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      if (env.MATCH_ENGINE !== 'ml') return null;
      try {
        const manifest = readJson('manifest.json');
        const classifier = createClassifier(readJson('classifier.json'));
        const engine = {
          version: manifest.version,
          manifest,
          classifier,
          embeddingsAvailable: false,
          /** Embeds texts; resolves to null if the embedder cannot run. */
          async embed(texts) {
            try {
              if (!extractorPromise) extractorPromise = loadExtractor();
              const extractor = await extractorPromise;
              const out = await extractor(texts, { pooling: 'mean', normalize: true });
              engine.embeddingsAvailable = true;
              return out.tolist();
            } catch (err) {
              console.error('[ml] embedder unavailable, matching without text embeddings:', err.message);
              extractorPromise = Promise.reject(err);
              extractorPromise.catch(() => {});
              return null;
            }
          },
        };
        console.log(`[ml] match model ${manifest.version} loaded (${manifest.classifier?.trees} trees)`);
        return engine;
      } catch (err) {
        console.error('[ml] model not loaded, using rule-based matching:', err.message);
        return null;
      }
    })();
  }
  return enginePromise;
}

/** Warms the model up at server start so the first report is not slow. */
export async function warmUpEngine() {
  const engine = await getEngine();
  if (engine) await engine.embed(['warm up']);
  return engine;
}

/** Cache key for an item's embedding: changes when its text or the model changes. */
export function embeddingKey(engine, item) {
  return crypto
    .createHash('sha1')
    .update(`${engine.version}\n${embedText(item)}`)
    .digest('hex')
    .slice(0, 20);
}

export function dot(a, b) {
  if (!a || !b || a.length !== b.length) return null;
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += a[i] * b[i];
  return s;
}

/** Test hook: reset the cached engine (e.g. after changing env). */
export function resetEngineForTests() {
  enginePromise = null;
  extractorPromise = null;
}
