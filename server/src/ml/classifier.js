// Evaluates the gradient-boosted tree model exported by ml/train_matcher.py.
// Pure JavaScript, no native dependencies: about 300 small trees, well under 1 ms per pair.

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function evalTree(tree, x) {
  let node = 0;
  // left === -1 marks a leaf; its value is stored in `value`.
  while (tree.left[node] !== -1) {
    const v = x[tree.feature[node]];
    if (v === null || v === undefined || Number.isNaN(v)) {
      node = tree.defaultLeft[node] ? tree.left[node] : tree.right[node];
    } else {
      // XGBoost compares in float32: x < threshold goes left.
      node = Math.fround(v) < tree.threshold[node] ? tree.left[node] : tree.right[node];
    }
  }
  return tree.value[node];
}

/** Piecewise-linear interpolation over the isotonic calibration table. */
function calibrate(p, table) {
  if (!table || !table.x || table.x.length < 2) return p;
  const { x, y } = table;
  if (p <= x[0]) return y[0];
  if (p >= x[x.length - 1]) return y[y.length - 1];
  let lo = 0;
  let hi = x.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (x[mid] <= p) lo = mid;
    else hi = mid;
  }
  const span = x[hi] - x[lo];
  const t = span > 0 ? (p - x[lo]) / span : 0;
  return y[lo] + t * (y[hi] - y[lo]);
}

export function createClassifier(model) {
  if (!model || !Array.isArray(model.trees) || !Array.isArray(model.feature_names)) {
    throw new Error('Invalid classifier model');
  }
  const trees = model.trees.map((t) => ({
    left: Int32Array.from(t.left),
    right: Int32Array.from(t.right),
    feature: Int32Array.from(t.feature),
    threshold: Float32Array.from(t.threshold),
    defaultLeft: Uint8Array.from(t.default_left),
    value: Float64Array.from(t.value),
  }));

  return {
    featureNames: model.feature_names,
    /** Raw model probability (before calibration). */
    rawProbability(vector) {
      let margin = model.base_margin;
      for (const tree of trees) margin += evalTree(tree, vector);
      return sigmoid(margin);
    },
    /** Calibrated probability that the pair is the same physical item. */
    predict(vector) {
      return calibrate(this.rawProbability(vector), model.calibration);
    },
  };
}
