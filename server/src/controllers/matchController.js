import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { serializeItem } from '../utils/serialize.js';

function serializeMatch(matchDoc, viewer) {
  const m = typeof matchDoc.toObject === 'function' ? matchDoc.toObject() : { ...matchDoc };
  m.lostItem = serializeItem(m.lostItem, viewer);
  m.foundItem = serializeItem(m.foundItem, viewer);
  return m;
}

export const getItemMatches = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  const isOwner = item.reporter.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    return next(new AppError('Not authorized to view matches for this item', 403));
  }

  const field = item.type === 'lost' ? 'lostItem' : 'foundItem';
  // Only admins see the score that includes the finder's private notes.
  const query = Match.find({ [field]: item._id, status: { $ne: 'dismissed' } });
  if (isAdmin) query.select('+privateScore');
  const docs = await query
    .populate({ path: 'lostItem', populate: { path: 'reporter', select: 'name role' } })
    .populate({ path: 'foundItem', populate: { path: 'reporter', select: 'name role' } })
    .sort({ score: -1 });

  const matches = docs
    .filter((d) => d.lostItem && d.foundItem)
    .map((d) => serializeMatch(d, req.user));

  return res.json({ matches });
});

const INACTIVE_ITEM_STATUSES = new Set(['returned', 'closed', 'expired']);

export const getMyMatches = asyncHandler(async (req, res) => {
  const myItems = await Item.find({ reporter: req.user._id }).select('_id');
  const myIds = myItems.map((i) => i._id);

  if (myIds.length === 0) {
    return res.json({ matches: [] });
  }

  const docs = await Match.find({
    $or: [{ lostItem: { $in: myIds } }, { foundItem: { $in: myIds } }],
    status: { $nin: ['dismissed', 'claimed'] },
  })
    .populate({ path: 'lostItem', populate: { path: 'reporter', select: 'name role' } })
    .populate({ path: 'foundItem', populate: { path: 'reporter', select: 'name role' } })
    .sort({ score: -1 });

  const matches = docs
    .filter(
      (d) =>
        d.lostItem &&
        d.foundItem &&
        !INACTIVE_ITEM_STATUSES.has(d.lostItem.status) &&
        !INACTIVE_ITEM_STATUSES.has(d.foundItem.status)
    )
    .map((d) => serializeMatch(d, req.user));

  return res.json({ matches });
});

export const dismissMatch = asyncHandler(async (req, res, next) => {
  const match = await Match.findById(req.params.id)
    .populate('lostItem', 'reporter')
    .populate('foundItem', 'reporter');

  if (!match) {
    return next(new AppError('Match not found', 404));
  }

  const userId = req.user._id.toString();
  const isLostReporter = match.lostItem?.reporter?.toString() === userId;
  const isFoundReporter = match.foundItem?.reporter?.toString() === userId;

  if (!isLostReporter && !isFoundReporter) {
    return next(new AppError('Only a reporter of either item can dismiss this match', 403));
  }

  match.status = 'dismissed';
  await match.save();

  return res.json({ match });
});

export const getDemoMatch = asyncHandler(async (req, res) => {
  const docs = await Match.find({ status: { $ne: 'dismissed' } })
    .populate({ path: 'lostItem', populate: { path: 'reporter', select: 'name role' } })
    .populate({ path: 'foundItem', populate: { path: 'reporter', select: 'name role' } })
    .sort({ score: -1 });

  const best = docs.find(
    (d) =>
      d.lostItem &&
      d.foundItem &&
      d.lostItem.isDemo &&
      d.foundItem.isDemo &&
      !d.lostItem.isSensitive &&
      !d.foundItem.isSensitive
  );

  if (!best) {
    return res.status(204).end();
  }

  return res.json({ match: serializeMatch(best, null) });
});
