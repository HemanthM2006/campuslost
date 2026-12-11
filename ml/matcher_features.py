"""Python port of server/src/utils/text.js, server/src/ml/features.js and the
rule-based scorer in server/src/services/matcher.js.

Every function here must produce exactly the same numbers as the JavaScript
version. The JS parity test (server/tests/mlParity.test.js) checks this on
fixtures that train_matcher.py writes.
"""
import json
import math
import os
import re
from datetime import datetime, timezone

_HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
SPEC_PATH = os.environ.get("CAMPUSLOST_SPEC", os.path.join(_HERE, "shared_spec.json"))
with open(SPEC_PATH, encoding="utf-8") as fh:
    SPEC = json.load(fh)

STOPWORDS = set(SPEC["stopwords"])
SYNONYMS = dict(SPEC["synonyms"])
COLOR_FAMILIES = dict(SPEC["color_families"])
FEATURE_NAMES = list(SPEC["feature_names"])
CATEGORIES = {c["id"]: c for c in SPEC["categories"]}
ZONES = {z["id"]: z for z in SPEC["zones"]}
FLOORS = list(SPEC["floors"])
MS_PER_DAY = 24 * 60 * 60 * 1000
MAX_HOPS = 4

_NON_ALNUM = re.compile(r"[^a-z0-9]+")
_ORDINAL = re.compile(r"^\d+(st|nd|rd|th)$")
_TIME = re.compile(r"^\d{1,2}(am|pm)$")


def round4(x):
    # Math.round(x * 10000) / 10000 (JS rounds .5 towards +infinity)
    return math.floor(x * 10000 + 0.5) / 10000


def tokenize(text):
    if not text or not isinstance(text, str):
        return []
    raw = _NON_ALNUM.sub(" ", text.lower()).strip().split()
    tokens = []
    for word in raw:
        if len(word) < 2 or word in STOPWORDS:
            continue
        if word in SYNONYMS:
            word = SYNONYMS[word]
        if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
            word = word[:-1]
        if len(word) < 2 or word in STOPWORDS:
            continue
        tokens.append(word)
    return tokens


def _tf(tokens):
    tf = {}
    for t in tokens:
        tf[t] = tf.get(t, 0) + 1
    return tf


def cosine_similarity(a, b):
    if not a or not b:
        return 0.0
    ta, tb = _tf(a), _tf(b)
    dot = 0
    mag_a = 0
    for term, ca in ta.items():
        mag_a += ca * ca
        if term in tb:
            dot += ca * tb[term]
    mag_b = sum(cb * cb for cb in tb.values())
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot / (math.sqrt(mag_a) * math.sqrt(mag_b))


def token_intersection(a, b):
    sb = set(b)
    out = []
    for t in a:
        if t in sb and t not in out:
            out.append(t)
    return out


def to_ms(value):
    if isinstance(value, (int, float)):
        return int(value)
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    epoch = datetime(1970, 1, 1, tzinfo=timezone.utc)
    delta = dt - epoch
    return delta.days * MS_PER_DAY + delta.seconds * 1000 + delta.microseconds // 1000


def is_adjacent(a, b):
    if not a or not b or a == b:
        return False
    za = ZONES.get(a)
    return bool(za and b in za["adjacent"])


def embed_text(item):
    parts = [str(item.get(k) or "").strip() for k in ("title", "description", "color", "brand")]
    return ". ".join(p for p in parts if p)


def public_tokens(item):
    return tokenize(" ".join(str(item.get(k)) for k in ("title", "description", "color", "brand") if item.get(k)))


def identifier_tokens(tokens):
    out = set()
    for t in tokens:
        if len(t) < 3 or not re.search(r"\d", t):
            continue
        if _ORDINAL.match(t) or _TIME.match(t):
            continue
        out.add(t)
    return out


def _color_set(item):
    from_field = tokenize(item.get("color") or "")
    source = from_field if from_field else tokenize(f"{item.get('title') or ''} {item.get('description') or ''}")
    return {t for t in source if t in COLOR_FAMILIES}


def color_features(lost, found):
    a, b = _color_set(lost), _color_set(found)
    if not a or not b:
        return {"color_match": 0, "color_conflict": 0}
    if a & b:
        return {"color_match": 1, "color_conflict": 0}
    fam_a = {COLOR_FAMILIES[w] for w in a}
    if any(COLOR_FAMILIES[w] in fam_a for w in b):
        return {"color_match": 0.5, "color_conflict": 0}
    return {"color_match": 0, "color_conflict": 1}


def _norm_brand(s):
    return _NON_ALNUM.sub("", str(s or "").lower())


def levenshtein(a, b):
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur = [i]
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost))
        prev = cur
    return prev[len(b)]


def _brands_agree(a, b):
    if a == b:
        return True
    if len(a) >= 3 and len(b) >= 3 and (a.startswith(b) or b.startswith(a)):
        return True
    if min(len(a), len(b)) >= 5 and levenshtein(a, b) <= 1:
        return True
    return False


def brand_features(lost, found, lost_tokens, found_tokens):
    a, b = _norm_brand(lost.get("brand")), _norm_brand(found.get("brand"))
    if a and b:
        if _brands_agree(a, b):
            return {"brand_match": 1, "brand_conflict": 0}
        return {"brand_match": 0, "brand_conflict": 1}
    brand = a or b
    other = found_tokens if a else lost_tokens
    if brand and any(_brands_agree(brand, _norm_brand(t)) for t in other):
        return {"brand_match": 0.5, "brand_conflict": 0}
    return {"brand_match": 0, "brand_conflict": 0}


_ZONE_ORDER = [z["id"] for z in SPEC["zones"]]


def zone_hops(a, b):
    if not a or not b or a == "other" or b == "other":
        return MAX_HOPS
    if a == b:
        return 0
    seen = {a}
    frontier = [a]
    for hops in range(1, MAX_HOPS):
        nxt = []
        for z in frontier:
            for cand in _ZONE_ORDER:
                if cand in seen:
                    continue
                if is_adjacent(z, cand):
                    if cand == b:
                        return hops
                    seen.add(cand)
                    nxt.append(cand)
        frontier = nxt
        if not frontier:
            break
    return MAX_HOPS


def _jaccard(a, b):
    sa, sb = set(a), set(b)
    if not sa and not sb:
        return 0.0
    inter = len(sa & sb)
    return inter / (len(sa) + len(sb) - inter)


def pair_features(lost, found, emb_cos=None):
    lt, ft = public_tokens(lost), public_tokens(found)
    li, fi = identifier_tokens(lt), identifier_tokens(ft)
    shared_ident = len(li & fi)

    hidden = tokenize(found.get("hiddenDetail") or "")
    hset, lset = set(hidden), set(lt)
    hidden_hits = len(hset & lset)
    hidden_ident = len(identifier_tokens(hidden) & li)

    delta = (to_ms(found["date"]) - to_ms(lost["date"])) / MS_PER_DAY
    delta = max(-3, min(30, delta))

    lz, fz = lost.get("zone"), found.get("zone")
    same_zone = 1 if (lz and lz == fz and lz != "other") else 0
    lf, ff = lost.get("floor"), found.get("floor")
    both_floors = bool(lf and ff)

    f = {
        "emb_cos": None if emb_cos is None else round4(emb_cos),
        "tok_cos": round4(cosine_similarity(lt, ft)),
        "tok_jaccard": round4(_jaccard(lt, ft)),
        "shared_ident": min(3, shared_ident),
        "hidden_overlap": round4(hidden_hits / len(hset)) if hset else 0,
        "hidden_ident": min(3, hidden_ident),
        "has_hidden": 1 if hset else 0,
        **color_features(lost, found),
        **brand_features(lost, found, lt, ft),
        "same_zone": same_zone,
        "same_floor": 1 if (same_zone and both_floors and lf == ff) else 0,
        "floor_conflict": 1 if (same_zone and both_floors and lf != ff) else 0,
        "zone_hops": zone_hops(lz, fz),
        "any_other_zone": 1 if (lz == "other" or fz == "other") else 0,
        "loc_detail_overlap": round4(
            _jaccard(tokenize(lost.get("locationDetail") or ""), tokenize(found.get("locationDetail") or ""))
        ),
        "delta_days": round4(delta),
        "min_tokens": min(30, len(lt), len(ft)),
        "is_sensitive": 1 if CATEGORIES.get(found["category"], {}).get("sensitive") else 0,
    }
    return f


def public_view(found):
    """The found item as used for the score shown to the lost reporter: private
    finder notes are left out so the score cannot be used to guess them."""
    out = dict(found)
    out["hiddenDetail"] = ""
    return out


def feature_vector(f):
    return [float("nan") if f[n] is None else float(f[n]) for n in FEATURE_NAMES]


# ---- Rule-based baseline (server/src/services/matcher.js), for comparison ----

def rule_score(lost, found):
    if lost["category"] != found["category"]:
        return None
    lm, fm = to_ms(lost["date"]), to_ms(found["date"])
    if fm < lm - MS_PER_DAY:
        return None
    lt = tokenize(" ".join(str(lost.get(k)) for k in ("title", "description", "color", "brand") if lost.get(k)))
    ft = tokenize(" ".join(str(found.get(k)) for k in ("title", "description", "color", "brand") if found.get(k)))
    text = cosine_similarity(lt, ft) * 25
    lz, fz = lost.get("zone"), found.get("zone")
    if lz == "other" or fz == "other":
        loc = 5
    elif lz and lz == fz:
        loc = 20 if (lost.get("floor") and found.get("floor") and lost.get("floor") == found.get("floor")) else 15
    elif is_adjacent(lz, fz):
        loc = 10
    else:
        loc = 0
    diff = abs(fm - lm) / MS_PER_DAY
    date = 15 if diff <= 1 else 0 if diff >= 14 else 15 * (14 - diff) / 13
    attrs = 0
    if (lost.get("color") or "").strip().lower() and (lost.get("color") or "").strip().lower() == (found.get("color") or "").strip().lower():
        attrs += 5
    if (lost.get("brand") or "").strip().lower() and (lost.get("brand") or "").strip().lower() == (found.get("brand") or "").strip().lower():
        attrs += 5
    return min(100, round(30 + text + loc + date + attrs))
