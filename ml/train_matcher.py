# %% [markdown]
# # CampusLost matcher: training notebook
#
# Trains the two parts of the CampusLost "is this my item?" model and packages them
# for the Node server:
#
# 1. **Text embedder**: `all-MiniLM-L6-v2` fine-tuned on lost/found description pairs
#    (uses both T4 GPUs via data parallelism), exported to int8 ONNX (about 23 MB).
# 2. **Match classifier**: gradient-boosted trees (XGBoost, GPU) over pair features
#    (text meaning, shared IDs, the finder's private notes, colour, brand, campus
#    distance, days apart), with isotonic calibration so the output reads as a
#    confidence. The hyper-parameter search runs one worker per GPU.
#
# Output: `/kaggle/working/campuslost-model.zip`. Unzip it into `campuslost/server/ml-model/`.
#
# Run with **Accelerator: GPU T4 x2** and **Internet: on** (to download the base model).
# Set `QUICK = True` for a fast smoke run.

# %%
import os, sys, json, math, time, random, shutil, subprocess, zipfile
from concurrent.futures import ThreadPoolExecutor

ON_KAGGLE = os.path.exists("/kaggle/working")
QUICK = os.environ.get("QUICK") == "1" or "--quick" in sys.argv
INSTALL = "--install" in sys.argv  # local only: copy the result into server/ml-model

def _ensure(pkgs):
    missing = []
    for mod, pip_name in pkgs:
        try:
            __import__(mod)
        except ImportError:
            missing.append(pip_name)
    if missing:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", *missing])

_ensure([("onnx", "onnx"), ("onnxruntime", "onnxruntime"), ("xgboost", "xgboost"),
         ("sentence_transformers", "sentence-transformers>=3"), ("sklearn", "scikit-learn"),
         ("datasets", "datasets")])

import numpy as np
import torch
import xgboost as xgb
import onnxruntime as ort
from sklearn.isotonic import IsotonicRegression
from sklearn.metrics import roc_auc_score, log_loss

HERE = os.getcwd() if ON_KAGGLE else os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import matcher_features as mf
import synth

WORK = "/kaggle/working" if ON_KAGGLE else os.path.join(HERE, "out")
OUT = os.path.join(WORK, "campuslost-model")
BASE_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
N_OBJECTS = 3000 if QUICK else 60000
SEED = 7
N_GPU = torch.cuda.device_count()
random.seed(SEED); np.random.seed(SEED); torch.manual_seed(SEED)
shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT, exist_ok=True)
print(f"Kaggle={ON_KAGGLE} quick={QUICK} GPUs={N_GPU} "
      f"{[torch.cuda.get_device_name(i) for i in range(N_GPU)]}")

# %% [markdown]
# ## 1. Synthetic training pairs
# Split by object so the same object never appears in both train and test.

# %%
t0 = time.time()
pairs, triplets = synth.generate(N_OBJECTS, seed=SEED)
groups = np.array([p["group"] for p in pairs])
rng = np.random.default_rng(SEED)
perm = rng.permutation(N_OBJECTS)
split_of = np.empty(N_OBJECTS, dtype=object)
split_of[perm[: int(0.8 * N_OBJECTS)]] = "train"
split_of[perm[int(0.8 * N_OBJECTS): int(0.9 * N_OBJECTS)]] = "val"
split_of[perm[int(0.9 * N_OBJECTS):]] = "test"
for p in pairs:
    p["split"] = split_of[p["group"]]
train_groups = set(np.where(split_of == "train")[0].tolist())
print(f"{len(pairs)} pairs ({sum(p['label'] for p in pairs)} positive) in {time.time()-t0:.1f}s")
print("example lost :", pairs[0]["lost"]["title"], "|", pairs[0]["lost"]["description"])
print("example found:", pairs[0]["found"]["title"], "|", pairs[0]["found"]["description"])

with open(os.path.join(HERE, "eval_pairs.json"), encoding="utf-8") as fh:
    EVAL = json.load(fh)

# %% [markdown]
# ## 2. Fine-tune the text embedder (multi-GPU)
# MultipleNegativesRankingLoss with a hard negative per example. With 2 GPUs the
# Hugging Face trainer splits every batch across both cards.

# %%
from sentence_transformers import SentenceTransformer, SentenceTransformerTrainer, SentenceTransformerTrainingArguments, losses
from sentence_transformers.training_args import BatchSamplers
from datasets import Dataset

train_triplets = [t[1:] for t in triplets if t[0] in train_groups]
if QUICK:
    train_triplets = train_triplets[:1500]
ds = Dataset.from_dict({
    "anchor": [t[0] for t in train_triplets],
    "positive": [t[1] for t in train_triplets],
    "negative": [t[2] for t in train_triplets],
})

st_base = SentenceTransformer(BASE_MODEL)
st_model = SentenceTransformer(BASE_MODEL)
st_model.max_seq_length = 256
args = SentenceTransformerTrainingArguments(
    output_dir=os.path.join(WORK, "st-run"),
    num_train_epochs=1,
    per_device_train_batch_size=32 if QUICK else 128,
    learning_rate=3e-5,
    warmup_ratio=0.1,
    fp16=N_GPU > 0,
    batch_sampler=BatchSamplers.NO_DUPLICATES,
    logging_steps=25 if QUICK else 100,
    save_strategy="no",
    report_to="none",
    seed=SEED,
)
t0 = time.time()
trainer = SentenceTransformerTrainer(model=st_model, args=args, train_dataset=ds,
                                     loss=losses.MultipleNegativesRankingLoss(st_model))
trainer.train()
print(f"fine-tuned on {len(ds)} triplets across {max(1, N_GPU)} device(s) in {time.time()-t0:.0f}s")

# %% [markdown]
# ## 3. Export to int8 ONNX and pick the better embedder
# Both the base and the fine-tuned model are exported exactly as the server will run
# them, then compared on the hand-written evaluation set.

# %%
from onnxruntime.quantization import quantize_dynamic, QuantType

class _LastHidden(torch.nn.Module):
    def __init__(self, m):
        super().__init__(); self.m = m
    def forward(self, input_ids, attention_mask, token_type_ids):
        return self.m(input_ids=input_ids, attention_mask=attention_mask,
                      token_type_ids=token_type_ids).last_hidden_state

def export_embedder(st, out_dir):
    os.makedirs(os.path.join(out_dir, "onnx"), exist_ok=True)
    hf = st[0].auto_model.float().cpu().eval()
    tok = st.tokenizer
    tok.model_max_length = 256
    dummy = tok(["a blue milton bottle found in the library"], return_tensors="pt")
    fp32 = os.path.join(out_dir, "onnx", "model_fp32.onnx")
    kwargs = dict(input_names=["input_ids", "attention_mask", "token_type_ids"],
                  output_names=["last_hidden_state"],
                  dynamic_axes={n: {0: "batch", 1: "seq"} for n in
                                ["input_ids", "attention_mask", "token_type_ids", "last_hidden_state"]},
                  opset_version=17)
    args_ = (dummy["input_ids"], dummy["attention_mask"], dummy["token_type_ids"])
    try:
        torch.onnx.export(_LastHidden(hf), args_, fp32, dynamo=False, **kwargs)
    except TypeError:
        torch.onnx.export(_LastHidden(hf), args_, fp32, **kwargs)
    quantize_dynamic(fp32, os.path.join(out_dir, "onnx", "model_quantized.onnx"), weight_type=QuantType.QInt8)
    os.remove(fp32)
    for extra in os.listdir(os.path.join(out_dir, "onnx")):
        if extra.endswith(".data"):
            os.remove(os.path.join(out_dir, "onnx", extra))
    tok.save_pretrained(out_dir)
    hf.config.save_pretrained(out_dir)
    # Keep only the files transformers.js needs.
    for f in os.listdir(out_dir):
        if f not in {"onnx", "config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json"}:
            p = os.path.join(out_dir, f)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)

class OnnxEmbedder:
    """Mirrors the server: int8 ONNX, mean pooling, L2 normalisation."""
    def __init__(self, model_dir):
        from transformers import AutoTokenizer
        self.tok = AutoTokenizer.from_pretrained(model_dir)
        so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count() or 2
        self.sess = ort.InferenceSession(os.path.join(model_dir, "onnx", "model_quantized.onnx"), so,
                                         providers=["CPUExecutionProvider"])
    def encode(self, texts, batch=256):
        out = []
        for i in range(0, len(texts), batch):
            enc = self.tok(texts[i:i + batch], padding=True, truncation=True, max_length=256, return_tensors="np")
            feeds = {k: enc[k].astype(np.int64) for k in ("input_ids", "attention_mask", "token_type_ids")}
            h = self.sess.run(["last_hidden_state"], feeds)[0]
            m = feeds["attention_mask"][..., None].astype(np.float32)
            v = (h * m).sum(1) / np.clip(m.sum(1), 1e-9, None)
            out.append(v / np.clip(np.linalg.norm(v, axis=1, keepdims=True), 1e-12, None))
        return np.vstack(out).astype(np.float32)

def eval_retrieval(emb):
    """MRR of the true found report among every found report in the eval set."""
    lost = [mf.embed_text(p["lost"]) for p in EVAL["pairs"]]
    found = [mf.embed_text(p["found"]) for p in EVAL["pairs"]] + [mf.embed_text(d) for d in EVAL["distractors"]]
    L, F = emb.encode(lost), emb.encode(found)
    sims = L @ F.T
    ranks = [(sims[i] > sims[i, i]).sum() + 1 for i in range(len(lost))]
    return float(np.mean([1 / r for r in ranks])), float(np.mean([r == 1 for r in ranks]))

cand_dirs = {"base": os.path.join(WORK, "emb-base"), "finetuned": os.path.join(WORK, "emb-finetuned")}
export_embedder(st_base, cand_dirs["base"])
export_embedder(st_model, cand_dirs["finetuned"])
retrieval = {k: eval_retrieval(OnnxEmbedder(d)) for k, d in cand_dirs.items()}
for k, (mrr, top1) in retrieval.items():
    print(f"{k:10s} eval-set retrieval: MRR={mrr:.3f} top1={top1:.3f}")
chosen = "finetuned" if retrieval["finetuned"][0] >= retrieval["base"][0] else "base"
print("using embedder:", chosen)
shutil.copytree(cand_dirs[chosen], os.path.join(OUT, "embedder"))
EMB = OnnxEmbedder(os.path.join(OUT, "embedder"))

# %% [markdown]
# ## 4. Pair features
# Embeddings come from the exported int8 model so the classifier sees the same
# numbers the server will compute.

# %%
t0 = time.time()
texts = sorted({mf.embed_text(p["lost"]) for p in pairs} | {mf.embed_text(p["found"]) for p in pairs})
vecs = EMB.encode(texts)
emb_index = {t: i for i, t in enumerate(texts)}
print(f"embedded {len(texts)} texts in {time.time()-t0:.0f}s")

def emb_cos_for(lost, found):
    return float(vecs[emb_index[mf.embed_text(lost)]] @ vecs[emb_index[mf.embed_text(found)]])

def rows_for(split, augment):
    X, y = [], []
    for p in pairs:
        if p["split"] != split:
            continue
        cos = emb_cos_for(p["lost"], p["found"])
        if augment and random.random() < 0.08:
            cos = None  # teach the model to cope when the embedder is unavailable
        f = mf.pair_features(p["lost"], p["found"], cos)
        X.append(mf.feature_vector(f)); y.append(p["label"])
        if augment and f["has_hidden"]:
            # The score shown to the lost reporter leaves out the finder's private notes.
            fp = mf.pair_features(p["lost"], mf.public_view(p["found"]), cos)
            X.append(mf.feature_vector(fp)); y.append(p["label"])
    return np.array(X, dtype=np.float32), np.array(y, dtype=np.float32)

Xtr, ytr = rows_for("train", True)
Xva, yva = rows_for("val", False)
Xte, yte = rows_for("test", False)
print(f"train {Xtr.shape}, val {Xva.shape}, test {Xte.shape}; positive rate {ytr.mean():.2f}")

# %% [markdown]
# ## 5. Gradient-boosted classifier: parallel search, one worker per GPU

# %%
grid = [dict(max_depth=d, eta=e, min_child_weight=w)
        for d in (4, 6) for e in (0.05, 0.1) for w in (1, 5)]
if QUICK:
    grid = grid[:2]

def fit(params, device):
    p = {"objective": "binary:logistic", "eval_metric": "logloss", "subsample": 0.85,
         "colsample_bytree": 0.9, "lambda": 1.0, "tree_method": "hist", "device": device,
         "seed": SEED, **params}
    dtr = xgb.DMatrix(Xtr, label=ytr, feature_names=mf.FEATURE_NAMES)
    dva = xgb.DMatrix(Xva, label=yva, feature_names=mf.FEATURE_NAMES)
    bst = xgb.train(p, dtr, num_boost_round=200 if QUICK else 800, evals=[(dva, "val")],
                    early_stopping_rounds=40, verbose_eval=False)
    return bst.best_score, bst.best_iteration, params, bst

devices = [f"cuda:{i}" for i in range(N_GPU)] or ["cpu"]
t0 = time.time()
with ThreadPoolExecutor(max_workers=len(devices)) as pool:
    results = list(pool.map(lambda ip: fit(ip[1], devices[ip[0] % len(devices)]), enumerate(grid)))
for s, it, prm, _ in sorted(results, key=lambda r: r[0]):
    print(f"val logloss {s:.4f} @ {it:4d} rounds  {prm}")
best_score, best_it, best_params, booster = min(results, key=lambda r: r[0])
booster = booster[: best_it + 1]
print(f"search on {devices} took {time.time()-t0:.0f}s; best {best_params}")

# %% [markdown]
# ## 6. Export trees, verify the exported model, calibrate

# %%
raw = json.loads(booster.save_raw(raw_format="json"))
F32_MAX = float(np.finfo(np.float32).max)

def json_threshold(v):
    # XGBoost can emit +/-inf split conditions; JSON has no Infinity, so Node's
    # JSON.parse would reject the file. +/-float32 max gives the same comparisons
    # for every finite (float32) feature value.
    v = float(np.float32(v))
    if math.isinf(v):
        return F32_MAX if v > 0 else -F32_MAX
    return v

trees = []
for t in raw["learner"]["gradient_booster"]["model"]["trees"]:
    left = t["left_children"]
    trees.append({
        "left": left, "right": t["right_children"], "feature": t["split_indices"],
        "threshold": [json_threshold(v) for v in t["split_conditions"]],
        "default_left": [int(v) for v in t["default_left"]],
        "value": [float(v) if left[i] == -1 else 0.0 for i, v in enumerate(t["split_conditions"])],
    })

def tree_sum(x):
    s = 0.0
    for t in trees:
        n = 0
        while t["left"][n] != -1:
            v = x[t["feature"][n]]
            if math.isnan(v):
                n = t["left"][n] if t["default_left"][n] else t["right"][n]
            else:
                n = t["left"][n] if np.float32(v) < np.float32(t["threshold"][n]) else t["right"][n]
        s += t["value"][n]
    return s

margins = booster.predict(xgb.DMatrix(Xva[:2000], feature_names=mf.FEATURE_NAMES), output_margin=True)
offsets = np.array([m - tree_sum(x) for m, x in zip(margins, Xva[:2000])])
base_margin = float(np.median(offsets))
assert offsets.std() < 1e-4, f"tree export mismatch (std {offsets.std()})"
print(f"exported {len(trees)} trees; base margin {base_margin:.5f}; export verified")

def raw_prob(X):
    return booster.predict(xgb.DMatrix(X, feature_names=mf.FEATURE_NAMES))

iso = IsotonicRegression(out_of_bounds="clip", y_min=0.0, y_max=1.0).fit(raw_prob(Xva), yva)
calib = {"x": [float(v) for v in iso.X_thresholds_], "y": [float(v) for v in iso.y_thresholds_]}

def prob(X):
    return np.interp(raw_prob(X), calib["x"], calib["y"])

pte = prob(Xte)
metrics = {"test_auc": float(roc_auc_score(yte, pte)), "test_logloss": float(log_loss(yte, np.clip(pte, 1e-6, 1 - 1e-6)))}
for thr in (0.5, 0.65, 0.85):
    sel = pte >= thr
    metrics[f"test_precision@{thr}"] = float(yte[sel].mean()) if sel.any() else None
    metrics[f"test_recall@{thr}"] = float(sel[yte == 1].mean())
print(json.dumps(metrics, indent=2))
importance = booster.get_score(importance_type="gain")
print("top features:", sorted(importance.items(), key=lambda kv: -kv[1])[:8])

# %% [markdown]
# ## 7. Hand-written evaluation set: new model vs the old rule-based scorer

# %%
eval_founds = [p["found"] for p in EVAL["pairs"]] + EVAL["distractors"]
ev = {"pairs": len(EVAL["pairs"]), "ml_top1": 0, "rule_top1": 0,
      "ml_pos": [], "ml_pos_private": [], "rule_pos": [], "ml_false_ge50": 0, "rule_false_ge50": 0}
cache = {}
def cos_of(a, b):
    for t in (a, b):
        if t not in cache:
            cache[t] = EMB.encode([t])[0]
    return float(cache[a] @ cache[b])

for i, p in enumerate(EVAL["pairs"]):
    lost = p["lost"]; scored = []
    for j, f in enumerate(eval_founds):
        if mf.rule_score(lost, f) is None:
            continue
        c = cos_of(mf.embed_text(lost), mf.embed_text(f))
        pub = prob(np.array([mf.feature_vector(mf.pair_features(lost, mf.public_view(f), c))], dtype=np.float32))[0]
        prv = prob(np.array([mf.feature_vector(mf.pair_features(lost, f, c))], dtype=np.float32))[0]
        scored.append((j, pub, prv, mf.rule_score(lost, f)))
    best_ml = max(scored, key=lambda s: s[1])[0]
    best_rule = max(scored, key=lambda s: s[3])[0]
    ev["ml_top1"] += best_ml == i; ev["rule_top1"] += best_rule == i
    for j, pub, prv, rule in scored:
        if j == i:
            ev["ml_pos"].append(round(float(pub) * 100)); ev["ml_pos_private"].append(round(float(prv) * 100)); ev["rule_pos"].append(rule)
        else:
            ev["ml_false_ge50"] += pub >= 0.5; ev["rule_false_ge50"] += rule >= 50

summary = {
    "pairs": ev["pairs"],
    "ml_top1": ev["ml_top1"], "rule_top1": ev["rule_top1"],
    "ml_median_true_score": float(np.median(ev["ml_pos"])), "rule_median_true_score": float(np.median(ev["rule_pos"])),
    "ml_true_ge85": int(sum(s >= 85 for s in ev["ml_pos"])), "ml_true_ge65": int(sum(s >= 65 for s in ev["ml_pos"])),
    "ml_true_ge50": int(sum(s >= 50 for s in ev["ml_pos"])), "rule_true_ge50": int(sum(s >= 50 for s in ev["rule_pos"])),
    "ml_private_median_true_score": float(np.median(ev["ml_pos_private"])),
    "ml_false_ge50": int(ev["ml_false_ge50"]), "rule_false_ge50": int(ev["rule_false_ge50"]),
}
print(json.dumps(summary, indent=2))
print("true-pair scores (ML, public):", ev["ml_pos"])
print("true-pair scores (rules):     ", ev["rule_pos"])

# %% [markdown]
# ## 8. Package for the server

# %%
with open(os.path.join(OUT, "classifier.json"), "w") as fh:
    json.dump({"feature_names": mf.FEATURE_NAMES, "base_margin": base_margin, "trees": trees,
               "calibration": calib}, fh, allow_nan=False)  # strict JSON for Node

# Parity fixtures: the server's test recomputes these features and probabilities.
fixtures = []
fx_pairs = [p for p in pairs if p["split"] == "test"][:60]
fx_pairs += [{"lost": p["lost"], "found": p["found"]} for p in EVAL["pairs"]]
for p in fx_pairs:
    c = cos_of(mf.embed_text(p["lost"]), mf.embed_text(p["found"]))
    f = mf.pair_features(p["lost"], p["found"], c)
    fpub = mf.pair_features(p["lost"], mf.public_view(p["found"]), c)
    fixtures.append({
        "lost": p["lost"], "found": p["found"], "emb_cos": c,
        "features": f, "prob": float(prob(np.array([mf.feature_vector(f)], dtype=np.float32))[0]),
        "public_features": fpub,
        "public_prob": float(prob(np.array([mf.feature_vector(fpub)], dtype=np.float32))[0]),
        "no_emb_prob": float(prob(np.array([mf.feature_vector(mf.pair_features(p["lost"], p["found"], None))], dtype=np.float32))[0]),
    })
with open(os.path.join(OUT, "fixtures.json"), "w") as fh:
    json.dump(fixtures, fh, allow_nan=False)

manifest = {
    "version": time.strftime("%Y%m%d-%H%M%S"),
    "trained_on": "kaggle" if ON_KAGGLE else "local",
    "quick": QUICK,
    "devices": devices,
    "base_model": BASE_MODEL,
    "embedder": chosen,
    "embedder_retrieval": {k: {"mrr": v[0], "top1": v[1]} for k, v in retrieval.items()},
    "embedding_dim": int(vecs.shape[1]),
    "n_objects": N_OBJECTS, "n_pairs": len(pairs),
    "classifier": {"params": best_params, "trees": len(trees)},
    "metrics": metrics,
    "eval_set": summary,
}
with open(os.path.join(OUT, "manifest.json"), "w") as fh:
    json.dump(manifest, fh, indent=2)

zip_path = os.path.join(WORK, "campuslost-model.zip")
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(OUT):
        for f in files:
            full = os.path.join(root, f)
            zf.write(full, os.path.relpath(full, OUT))
print(f"wrote {zip_path} ({os.path.getsize(zip_path)/1e6:.1f} MB)")

if INSTALL and not ON_KAGGLE:
    dest = os.path.join(HERE, "..", "server", "ml-model")
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(OUT, dest)
    print("installed into", os.path.abspath(dest))
