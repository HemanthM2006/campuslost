import { campus } from '../config/campus.js';
import { env } from '../config/env.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { scoreMatch } from './matcher.js';
import { notifyMany } from './notify.js';
import { publicTitle } from '../utils/serialize.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const ELIGIBLE_STATUSES = ['open', 'matched'];

export async function findMatchesFor(item) {
  if (!item || !ELIGIBLE_STATUSES.includes(item.status)) {
    return [];
  }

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
  });

  const savedMatches = [];
  const notifications = [];
  const itemsToMarkMatched = new Set();

  for (const candidate of candidates) {
    const lostDoc = item.type === 'lost' ? item : candidate;
    const foundDoc = item.type === 'found' ? item : candidate;

    const result = scoreMatch(lostDoc, foundDoc, campus);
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
        score: result.score,
        breakdown: result.breakdown,
        sharedWords: result.sharedWords,
        status: 'suggested',
      });
      savedMatches.push(created);

      notifications.push(
        {
          user: lostDoc.reporter,
          kind: 'match',
          text: `Possible match (${result.score}%): found report "${publicTitle(foundDoc)}" for your lost "${lostDoc.title}"`,
          link: `/items/${lostDoc._id}`,
        },
        {
          user: foundDoc.reporter,
          kind: 'match',
          text: `Possible match (${result.score}%): lost report "${lostDoc.title}" for the "${foundDoc.title}" you reported`,
          link: `/items/${foundDoc._id}`,
        }
      );

      if (lostDoc.status === 'open') itemsToMarkMatched.add(lostDoc._id.toString());
      if (foundDoc.status === 'open') itemsToMarkMatched.add(foundDoc._id.toString());
    } else {
      existing.score = result.score;
      existing.breakdown = result.breakdown;
      existing.sharedWords = result.sharedWords;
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
