import { campus } from '../config/campus.js';
import { env } from '../config/env.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { scoreMatch } from './matcher.js';
import { notifyMany } from './notify.js';
import { publicTitle } from '../utils/serialize.js';
import { getEngine, embeddingKey, dot } from '../ml/engine.js';
import { embedText, pairFeatures } from '../ml/features.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ELIGIBLE_STATUSES = ['open', 'matched'];
const EMBED_BATCH = 16;
const ML_FIELDS = '+hiddenDetail +embedding +embeddingKey';

export const TIER_THRESHOLDS = { 'very-likely': 85, likely: 65 };
const TIER_RANK = { '': 0, possible: 1, likely: 2, 'very-likely': 3 };

export function tierFor(score) {
  if (score >= TIER_THRESHOLDS['very-likely']) return 'very-likely';
  if (score >= TIER_THRESHOLDS.likely) return 'likely';
  return 'possible';
}

function plain(doc) {
  if (!doc) return null;
  return typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
}

/**
 * Makes sure every item has an up-to-date cached embedding. Returns a Map of
 * item id -> vector, or null when the embedder is unavailable.
 */
async function ensureEmbeddings(engine, items) {
  const stale = items.filter(
    (it) => !Array.isArray(it.embedding) || !it.embedding.length || it.embeddingKey !== embeddingKey(engine, it)
  );
  for (let i = 0; i < stale.length; i += EMBED_BATCH) {
    const batch = stale.slice(i, i + EMBED_BATCH);
    const vectors = await engine.embed(batch.map(embedText));
    if (!vectors) return null;
    const ops = batch.map((it, j) => {
      it.embedding = vectors[j];
      it.embeddingKey = embeddingKey(engine, it);
      return {
        updateOne: {
          filter: { _id: it._id },
          update: { $set: { embedding: it.embedding, embeddingKey: it.embeddingKey } },
          timestamps: false,
        },
      };
    });
    await Item.bulkWrite(ops);
  }
  return new Map(items.map((it) => [it._id.toString(), it.embedding]));
}

function daysApart(lost, found) {
  return Math.round(Math.abs(new Date(found.date) - new Date(lost.date)) / MS_PER_DAY);
}

/** Plain-language evidence, built only from what the lost reporter is allowed to see. */
function buildReasons(f, lost, found) {
  const reasons = [];
  const detailsHidden = Boolean(found.isSensitive);
  if (!detailsHidden && f.shared_ident > 0) reasons.push('Same ID or serial number in both reports');
  if (f.emb_cos !== null && f.emb_cos >= 0.75) reasons.push('Descriptions say the same thing');
  else if (f.emb_cos !== null && f.emb_cos >= 0.6) reasons.push('Similar descriptions');
  if (!detailsHidden) {
    if (f.color_match === 1) reasons.push('Same colour');
    else if (f.color_match === 0.5) reasons.push('Similar colour');
    else if (f.color_conflict) reasons.push('Colours differ');
    if (f.brand_match === 1) reasons.push('Same brand');
    else if (f.brand_match === 0.5) reasons.push('Brand mentioned in the other report');
    else if (f.brand_conflict) reasons.push('Brands differ');
  }
  if (f.same_floor) reasons.push('Same place and floor');
  else if (f.same_zone) reasons.push('Same place on campus');
  else if (f.zone_hops === 1) reasons.push('Found right next to where it was lost');
  const days = daysApart(lost, found);
  reasons.push(days <= 1 ? 'Found within a day' : `Found ${days} days apart`);
  return reasons;
}

/**
 * Scores one (lost, found) pair. Uses the learned model when it is loaded and
 * falls back to the transparent rule-based score otherwise. Hard rules (same
 * category, eligible status, found not long before lost) always apply.
 */
export function scorePair(engine, embeddings, lost, found) {
  const rule = scoreMatch(lost, found, campus);
  if (!rule) return null;
  const sharedWords = found.isSensitive ? [] : rule.sharedWords;

  if (!engine) {
    const score = rule.score;
    return {
      score,
      privateScore: score,
      tier: tierFor(score),
      engine: 'rules',
      modelVersion: '',
      breakdown: rule.breakdown,
      sharedWords,
      reasons: [],
    };
  }

  const embCos = embeddings
    ? dot(embeddings.get(lost._id.toString()), embeddings.get(found._id.toString()))
    : null;
  // The visible score ignores the finder's private notes (see Match.privateScore).
  const pub = pairFeatures(lost, { ...found, hiddenDetail: '' }, embCos, campus);
  const priv = pairFeatures(lost, found, embCos, campus);
  const score = Math.round(engine.classifier.predict(pub.vector) * 100);
  const privateScore = Math.round(engine.classifier.predict(priv.vector) * 100);

  return {
    score,
    privateScore,
    tier: tierFor(score),
    engine: 'ml',
    modelVersion: engine.version,
    breakdown: rule.breakdown,
    sharedWords,
    reasons: buildReasons(pub.features, lost, found),
  };
}

/** Scores a specific pair by id (used when a finder reports against a lost item). */
export async function scorePairByIds(lostId, foundId) {
  const [lost, found] = await Promise.all([
    Item.findById(lostId).select(ML_FIELDS).lean(),
    Item.findById(foundId).select(ML_FIELDS).lean(),
  ]);
  if (!lost || !found) return null;
  const engine = await getEngine();
  const embeddings = engine ? await ensureEmbeddings(engine, [lost, found]) : null;
  return scorePair(engine, embeddings, lost, found);
}

function shortDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

function whereItIs(found) {
  if (found.heldAt === 'at-desk') {
    return `It is being kept at the ${campus.DESK.name} (${campus.DESK.hours}); bring your college ID.`;
  }
  return 'The finder has it: start a claim to arrange the handover.';
}

const LOST_SUBJECT = {
  'very-likely': 'Good news: your lost item has very likely been found',
  likely: 'Your lost item has likely been found',
  possible: 'Possible match for your lost item',
};

/** In-app + email notification for the person who lost the item. */
export function lostOwnerNotification(lost, found, result, { upgraded = false } = {}) {
  const zone = campus.getZone(found.zone)?.label || 'campus';
  const what = `"${publicTitle(found)}" was reported found at ${zone} on ${shortDate(found.date)}.`;
  let lead;
  if (result.tier === 'very-likely') {
    lead = `Good news: your lost "${lost.title}" has very likely been found (${result.score}% match).`;
  } else if (result.tier === 'likely') {
    lead = `Your lost "${lost.title}" has likely been found (${result.score}% match).`;
  } else {
    lead = `Possible match (${result.score}%) for your lost "${lost.title}".`;
  }
  if (upgraded) lead = `Stronger match: ${lead.charAt(0).toLowerCase()}${lead.slice(1)}`;
  const action =
    result.tier === 'possible'
      ? 'Open it to check whether it is yours.'
      : `${whereItIs(found)} Open the match to claim it.`;
  const text = `${lead} ${what} ${action}`.slice(0, 500);
  return {
    user: lost.reporter,
    kind: 'match',
    text,
    link: `/items/${lost._id}`,
    subject: upgraded ? `Update: ${LOST_SUBJECT[result.tier]}` : LOST_SUBJECT[result.tier],
  };
}

function finderNotification(lost, found, result) {
  const strength =
    result.tier === 'very-likely' ? 'very likely' : result.tier === 'likely' ? 'likely' : 'possibly';
  return {
    user: found.reporter,
    kind: 'match',
    text: `The "${found.title}" you found ${strength} belongs to someone who reported "${lost.title}" lost (${result.score}% match). We have let them know.`.slice(
      0,
      500
    ),
    link: `/items/${found._id}`,
  };
}

function matchFields(result) {
  return {
    score: result.score,
    privateScore: result.privateScore,
    tier: result.tier,
    engine: result.engine,
    modelVersion: result.modelVersion,
    breakdown: result.breakdown,
    sharedWords: result.sharedWords,
    reasons: result.reasons,
  };
}

export async function findMatchesFor(itemArg) {
  if (!itemArg || !ELIGIBLE_STATUSES.includes(itemArg.status)) {
    return [];
  }

  const item =
    (await Item.findById(itemArg._id).select(ML_FIELDS).lean()) || plain(itemArg);
  if (!ELIGIBLE_STATUSES.includes(item.status)) return [];

  const oppositeType = item.type === 'lost' ? 'found' : 'lost';
  const itemTime = new Date(item.date).getTime();

  const dateQuery =
    item.type === 'lost'
      ? { $gte: new Date(itemTime - MS_PER_DAY) }
      : { $lte: new Date(itemTime + MS_PER_DAY) };

  const candidates = await Item.find({
    _id: { $ne: item._id },
    type: oppositeType,
    category: item.category,
    status: { $in: ELIGIBLE_STATUSES },
    reporter: { $ne: item.reporter },
    date: dateQuery,
  })
    .select(ML_FIELDS)
    .lean();

  const engine = candidates.length ? await getEngine() : null;
  const embeddings = engine ? await ensureEmbeddings(engine, [item, ...candidates]) : null;

  const savedMatches = [];
  const notifications = [];
  const itemsToMarkMatched = new Set();

  for (const candidate of candidates) {
    const lostDoc = item.type === 'lost' ? item : candidate;
    const foundDoc = item.type === 'found' ? item : candidate;

    const result = scorePair(engine, embeddings, lostDoc, foundDoc);
    if (!result || result.score < env.MATCH_THRESHOLD) {
      continue;
    }

    const existing = await Match.findOne({
      lostItem: lostDoc._id,
      foundItem: foundDoc._id,
    });

    if (!existing) {
      const created = await Match.create({
        lostItem: lostDoc._id,
        foundItem: foundDoc._id,
        ...matchFields(result),
        notifiedTier: result.tier,
        status: 'suggested',
      });
      savedMatches.push(created);
      notifications.push(
        lostOwnerNotification(lostDoc, foundDoc, result),
        finderNotification(lostDoc, foundDoc, result)
      );

      if (lostDoc.status === 'open') itemsToMarkMatched.add(lostDoc._id.toString());
      if (foundDoc.status === 'open') itemsToMarkMatched.add(foundDoc._id.toString());
    } else {
      Object.assign(existing, matchFields(result));
      // Tell the owner again if an edit made the match clearly stronger.
      if (
        existing.status === 'suggested' &&
        existing.source !== 'finder-reported' &&
        TIER_RANK[result.tier] > TIER_RANK[existing.notifiedTier || '']
      ) {
        notifications.push(lostOwnerNotification(lostDoc, foundDoc, result, { upgraded: true }));
        existing.notifiedTier = result.tier;
      }
      await existing.save();
      savedMatches.push(existing);

      if (existing.status !== 'dismissed') {
        if (lostDoc.status === 'open') itemsToMarkMatched.add(lostDoc._id.toString());
        if (foundDoc.status === 'open') itemsToMarkMatched.add(foundDoc._id.toString());
      }
    }
  }

  // Remove stale auto suggested matches that fell below threshold or became ineligible
  const matchedIds = new Set(savedMatches.map((m) => m._id.toString()));
  const sideField = item.type === 'lost' ? 'lostItem' : 'foundItem';
  const existingSuggested = await Match.find({
    [sideField]: item._id,
    status: 'suggested',
    source: { $ne: 'finder-reported' },
  });
  const staleIds = existingSuggested
    .filter((m) => !matchedIds.has(m._id.toString()))
    .map((m) => m._id);

  if (staleIds.length > 0) {
    await Match.deleteMany({ _id: { $in: staleIds } });
  }

  if (itemsToMarkMatched.size > 0) {
    await Item.updateMany(
      { _id: { $in: [...itemsToMarkMatched] }, status: 'open' },
      { $set: { status: 'matched' } }
    );
  }

  if (notifications.length > 0) {
    await notifyMany(notifications);
  }

  return savedMatches;
}
