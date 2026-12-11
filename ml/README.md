# CampusLost match model

CampusLost decides whether a found report is *your* lost item with a small learned
model that runs **inside the Node server**. There is no separate ML service, no GPU
and no paid API at run time.

| Part | What it does | Size | Runs on |
|------|--------------|------|---------|
| Text embedder | `all-MiniLM-L6-v2`, fine-tuned on lost/found pairs, int8 ONNX. Understands that "specs in a brown case" and "glasses with case" describe the same thing | ~23 MB | CPU, via `@huggingface/transformers` |
| Match classifier | Gradient-boosted trees over 20 pair features (meaning of the text, shared ID/serial numbers, the finder's private notes, colour and brand agreement, campus distance, floor, days apart), calibrated so the output reads as a confidence | ~1 MB JSON | Pure JavaScript, < 1 ms per pair |

Hard rules from the old engine still apply first (same category, report still open,
found no more than a day before it was lost). The old rule-based score is kept as an
automatic fallback (`MATCH_ENGINE=rules`, or if the model files are missing).

## Confidence tiers and notifications

| Score | Tier | What the owner of the lost item is told |
|-------|------|-----------------------------------------|
| 85-100 | Very likely | "Good news: your lost "…" has very likely been found (92% match)…" plus where it is (Security desk hours, or "the finder has it") |
| 65-84 | Likely | "Your lost "…" has likely been found…" |
| `MATCH_THRESHOLD`-64 | Possible | "Possible match… check whether it is yours" |

Owners get an in-app notification, an email (when SMTP is set up and they have not
turned emails off), and a green banner on **My activity** with a **Claim it** button.
If someone edits a report and the match moves up a tier, the owner is told again.

**Privacy:** the score the owner sees ignores the finder's private verification
notes. Otherwise someone could edit their lost report until the score jumps and work
out the private notes. Admins see both numbers ("private 96%").

## Training on Kaggle (2 x T4)

1. Rebuild the notebook if you changed any matching code: from `campuslost/` run
   `npm --prefix server run ml:spec` and then `python ml/build_notebook.py`.
2. Go to kaggle.com, then **Create** and **New Notebook**, then **File** and **Import Notebook**, and upload
   `ml/campuslost_matcher_kaggle.ipynb`.
3. In the right-hand panel set **Accelerator: GPU T4 x2** and switch **Internet** on
   (phone verification is needed once for both).
4. **Run All**. A full run takes about 20 to 40 minutes. Fine-tuning splits each batch
   across both GPUs, and the classifier settings search runs one worker per GPU.
5. Download `campuslost-model.zip` from the **Output** tab and unzip it into
   `campuslost/server/ml-model/`, replacing the old files.
6. Check it: `npm test` (the parity tests compare Node and Python on the bundled fixtures).
   Then commit `server/ml-model/`.

The notebook prints the hand-written evaluation results (new model compared with the
old rule-based scorer). The same numbers are saved in `server/ml-model/manifest.json`.

**Local quick run (CPU, for testing only):** with Python 3.11 or 3.12 and the packages
in `requirements.txt`, run `python ml/train_matcher.py --quick --install`.

### About the training data

CampusLost has no history of confirmed returns yet, so the model learns from
**simulated** reports (`synth.py`). One hidden object is described once by its owner
and once by a finder, with the noise real people add: different words, missing
brand, "navy" against "blue", typos, details only one side noticed, the item handed in
somewhere else, a few days' gap. Hard negatives share colour, brand and place but
differ in the details that matter. Quality is checked on `eval_pairs.json`, a
hand-written set the model never trains on.

Once real returns pile up, the next improvement is to export confirmed pairs
(approved claims) as extra positives and retrain.

## Deploying for free

The model ships inside the server, so deploying the app deploys the model.

### Recommended: Render free web service + MongoDB Atlas free tier

1. Create a free **MongoDB Atlas** M0 cluster and copy its connection string.
2. On **Render**, create a new **Web Service** from your GitHub repo:
   - Root directory: `campuslost`
   - Build command: `npm run build`
   - Start command: `npm start`
   - Instance type: **Free**
3. Environment variables: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ chars),
   `APP_URL` (your `https://….onrender.com` URL), `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
   Leave `MATCH_ENGINE=ml` and `ML_THREADS=1` as defaults.

What to expect on the free plan (512 MB RAM, a shared slice of one CPU):
- The model uses roughly 100 to 150 MB of RAM, which leaves room for the app.
- Each report is embedded **once** and cached in MongoDB, so matching a new report
  costs one embedding plus arithmetic on cached vectors. That is a fraction of a second
  on a laptop and at most a second or two on the free CPU.
- Free services sleep after 15 idle minutes, and the first request after that takes
  about a minute while it wakes up and loads the model. That is a hosting limit, not
  the model.
- Render's free disk is wiped on restart, so uploaded photos do not persist (this was
  already true before the model). Use a paid disk or object storage for real use.

### Why not Vercel for the server?

Vercel runs Express as serverless functions with a 250 MB bundle limit, and the
native ONNX runtime alone is about 200 MB. It also has no persistent disk for uploads.
Vercel is fine for the **frontend only** (build `client/`, point it at the Render API
with `CLIENT_URL`), but the single Render service above is simpler.

### If you need more compute for free

A **Hugging Face Space** (Docker SDK, free "CPU basic": 2 vCPU, 16 GB RAM) can run the
whole Node app with far more headroom than Render's free tier. It sleeps after about 48
hours without visits.
