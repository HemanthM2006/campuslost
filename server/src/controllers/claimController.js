import crypto from 'crypto';
import { Claim } from '../models/Claim.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { createNotification, notifyMany } from '../services/notify.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAudit } from '../utils/audit.js';
import { publicTitle, serializeItem } from '../utils/serialize.js';

export function isAdminOnlyItem(item) {
  return Boolean(item?.isSensitive || item?.heldAt === 'at-desk');
}

async function refreshItemStatusAfterClaimRemoved(item) {
  const activeCount = await Claim.countDocuments({
    item: item._id,
    status: { $in: ['pending', 'approved'] },
  });
  if (activeCount > 0) return;

  const hasMatch = await Match.exists({
    foundItem: item._id,
    status: { $ne: 'dismissed' },
  });
  await Item.updateOne(
    { _id: item._id, status: 'claim-pending' },
    { $set: { status: hasMatch ? 'matched' : 'open' } }
  );
}

export const createClaim = asyncHandler(async (req, res, next) => {
  const itemId = req.body.item || req.body.itemId;
  const lostItemId = req.body.lostItem || req.body.lostItemId || null;
  const { answers } = req.body;

  const item = await Item.findById(itemId);
  if (!item || item.isHidden) {
    return next(new AppError('Found item not found', 404));
  }

  if (item.type !== 'found') {
    return next(new AppError('Only found items can be claimed', 400));
  }

  if (item.reporter.toString() === req.user._id.toString()) {
    return next(new AppError('You cannot claim an item you reported', 400));
  }

  if (!['open', 'matched', 'claim-pending'].includes(item.status)) {
    return next(new AppError('This item is no longer available for claims', 400));
  }

  const approvedExists = await Claim.exists({ item: item._id, status: 'approved' });
  if (approvedExists) {
    return next(new AppError('A claim has already been approved for this item', 409));
  }

  const duplicate = await Claim.findOne({
    item: item._id,
    claimant: req.user._id,
    status: { $in: ['pending', 'approved'] },
  });
  if (duplicate) {
    return next(new AppError('You already have an active claim on this item', 409));
  }

  let validLostItemId = null;
  if (lostItemId) {
    const lostItem = await Item.findById(lostItemId);
    if (!lostItem) {
      return next(new AppError('Linked lost item not found', 404));
    }
    if (lostItem.type !== 'lost' || lostItem.reporter.toString() !== req.user._id.toString()) {
      return next(new AppError('Invalid linked lost item', 400));
    }
    validLostItemId = lostItem._id;
  } else {
    const activeMatches = await Match.find({
      foundItem: item._id,
      status: { $ne: 'dismissed' },
    }).populate('lostItem', 'reporter type status');

    const myMatchedLostIds = [
      ...new Set(
        activeMatches
          .filter(
            (m) =>
              m.lostItem &&
              m.lostItem.type === 'lost' &&
              ['open', 'matched'].includes(m.lostItem.status) &&
              m.lostItem.reporter?.toString() === req.user._id.toString()
          )
          .map((m) => m.lostItem._id.toString())
      ),
    ];

    if (myMatchedLostIds.length === 1) {
      validLostItemId = myMatchedLostIds[0];
    }
  }

  const claim = await Claim.create({
    item: item._id,
    lostItem: validLostItemId,
    claimant: req.user._id,
    answers: {
      identifyingDetails: answers.identifyingDetails.trim(),
      whereLost: answers.whereLost.trim(),
      whenLost: answers.whenLost.trim(),
    },
  });

  if (item.status !== 'claim-pending') {
    await Item.updateOne(
      { _id: item._id, status: { $in: ['open', 'matched'] } },
      { $set: { status: 'claim-pending' } }
    );
  }

  if (validLostItemId) {
    await Match.updateOne(
      { lostItem: validLostItemId, foundItem: item._id },
      { $set: { status: 'claimed' } }
    );
  }

  if (isAdminOnlyItem(item)) {
    const admins = await User.find({ role: 'admin' }).select('_id');
    const adminRecipients = admins.map((admin) => ({
      user: admin._id,
      kind: 'claim',
      text: `${req.user.name} submitted a claim for "${item.title}" (${item.refCode}) awaiting Security desk review.`,
      link: `/admin/claims/${claim._id}`,
    }));
    const adminIdSet = new Set(admins.map((a) => a._id.toString()));
    if (!adminIdSet.has(item.reporter.toString())) {
      adminRecipients.push({
        user: item.reporter,
        kind: 'claim',
        text: `${req.user.name} submitted a claim for "${item.title}". The Security desk will review it.`,
        link: `/claims/${claim._id}`,
      });
    }
    await notifyMany(adminRecipients);
  } else {
    await createNotification({
      user: item.reporter,
      kind: 'claim',
      text: `${req.user.name} submitted a claim for "${item.title}".`,
      link: `/claims/${claim._id}`,
    });
  }

  return res.status(201).json({ claim });
});

export const getMyClaims = asyncHandler(async (req, res) => {
  const docs = await Claim.find({ claimant: req.user._id })
    .populate({ path: 'item', populate: { path: 'reporter', select: 'name role' } })
    .populate('lostItem', 'title refCode status')
    .populate('claimant', 'name role')
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 });

  const claims = docs.map((doc) => {
    const obj = doc.toObject();
    obj.item = serializeItem(doc.item, req.user);
    return obj;
  });

  return res.json({ claims });
});

export const getIncomingClaims = asyncHandler(async (req, res) => {
  const myFoundItems = await Item.find({
    reporter: req.user._id,
    type: 'found',
  }).select('_id');

  const ids = myFoundItems.map((i) => i._id);
  if (ids.length === 0) {
    return res.json({ claims: [] });
  }

  const docs = await Claim.find({ item: { $in: ids } })
    .populate({
      path: 'item',
      select: '+hiddenDetail',
      populate: { path: 'reporter', select: 'name role' },
    })
    .populate('lostItem', 'title refCode status')
    .populate('claimant', 'name role')
    .populate('reviewedBy', 'name role')
    .sort({ createdAt: -1 });

  const claims = docs.map((doc) => {
    const obj = doc.toObject();
    obj.item = serializeItem(doc.item, req.user, { includeHiddenDetail: true });
    return obj;
  });

  return res.json({ claims });
});

export const getClaim = asyncHandler(async (req, res, next) => {
  const doc = await Claim.findById(req.params.id)
    .select('+handoverCode')
    .populate({
      path: 'item',
      select: '+hiddenDetail',
      populate: { path: 'reporter', select: 'name role' },
    })
    .populate('lostItem', 'title refCode status')
    .populate('claimant', 'name role')
    .populate('reviewedBy', 'name role')
    .populate('messages.sender', 'name role');

  if (!doc) {
    return next(new AppError('Claim not found', 404));
  }

  const userId = req.user._id.toString();
  const isClaimant = doc.claimant._id.toString() === userId;
  const isFinder = doc.item?.reporter?._id.toString() === userId;
  const isAdmin = req.user.role === 'admin';

  if (!isClaimant && !isFinder && !isAdmin) {
    return next(new AppError('Not authorized to view this claim', 403));
  }

  const rawCode = doc.handoverCode;
  const claim = doc.toObject();
  delete claim.handoverCode;
  claim.handoverRequired = Boolean(rawCode && !isAdminOnlyItem(doc.item));
  if (isClaimant && claim.status === 'approved' && rawCode) {
    claim.handoverCode = rawCode;
  }
  claim.item = serializeItem(doc.item, req.user, { includeHiddenDetail: true });
  return res.json({ claim });
});

export const addClaimMessage = asyncHandler(async (req, res, next) => {
  const claim = await Claim.findById(req.params.id).populate(
    'item',
    'title reporter type isSensitive category zone'
  );
  if (!claim) {
    return next(new AppError('Claim not found', 404));
  }

  const userId = req.user._id.toString();
  const isClaimant = claim.claimant.toString() === userId;
  const isFinder = claim.item.reporter.toString() === userId;
  const isAdmin = req.user.role === 'admin';

  if (!isClaimant && !isFinder && !isAdmin) {
    return next(new AppError('Not authorized to message on this claim', 403));
  }

  if (!['pending', 'approved'].includes(claim.status)) {
    return next(new AppError('Cannot send messages on a closed claim', 400));
  }

  claim.messages.push({
    sender: req.user._id,
    body: req.body.body.trim(),
    createdAt: new Date(),
  });
  await claim.save();

  const recipients = [];
  if (!isClaimant) {
    recipients.push({
      user: claim.claimant,
      kind: 'message',
      text: `New message on your claim for "${publicTitle(claim.item)}".`,
      link: `/claims/${claim._id}`,
    });
  }
  if (!isFinder) {
    recipients.push({
      user: claim.item.reporter,
      kind: 'message',
      text: `New message from claimant on "${claim.item.title}".`,
      link: `/claims/${claim._id}`,
    });
  }
  await notifyMany(recipients);

  const populated = await Claim.findById(claim._id).populate('messages.sender', 'name role');

  return res.status(201).json({ messages: populated.messages });
});

export const decideClaim = asyncHandler(async (req, res, next) => {
  const { decision, note = '' } = req.body;
  const claim = await Claim.findById(req.params.id).populate('item');

  if (!claim) {
    return next(new AppError('Claim not found', 404));
  }

  const item = claim.item;
  if (!item) {
    return next(new AppError('Associated item not found', 404));
  }

  const isAdmin = req.user.role === 'admin';
  const isFinder = item.reporter.toString() === req.user._id.toString();
  const adminOnly = isAdminOnlyItem(item);

  if (adminOnly && !isAdmin) {
    return next(
      new AppError('Only an admin can decide claims for sensitive or desk-held items', 403)
    );
  }
  if (!adminOnly && !isFinder && !isAdmin) {
    return next(new AppError('Not authorized to decide this claim', 403));
  }

  if (claim.status !== 'pending') {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  if (decision === 'reject' && !String(note || '').trim()) {
    return next(
      new AppError('Enter a reason for rejecting this claim', 400, {
        note: 'A rejection reason is required so the student knows why.',
      })
    );
  }

  if (decision === 'approve') {
    const otherApproved = await Claim.exists({
      item: item._id,
      _id: { $ne: claim._id },
      status: 'approved',
    });
    if (otherApproved) {
      return next(new AppError('Another claim is already approved for this item', 409));
    }

    const acquiredItem = await Item.findOneAndUpdate(
      {
        _id: item._id,
        status: { $in: ['open', 'matched', 'claim-pending'] },
        $or: [{ approvedClaim: null }, { approvedClaim: { $exists: false } }],
      },
      { $set: { approvedClaim: claim._id, status: 'claim-pending' } },
      { returnDocument: 'after' }
    );
    if (!acquiredItem) {
      return next(new AppError('Another claim is already approved for this item', 409));
    }

    const approvalUpdate = {
      status: 'approved',
      reviewedBy: req.user._id,
      reviewNote: note.trim(),
      decidedAt: new Date(),
      handoverAttempts: 0,
      handoverLockedUntil: null,
    };
    if (!adminOnly) {
      approvalUpdate.handoverCode = String(crypto.randomInt(1000, 10000));
    }

    const updatedClaim = await Claim.findOneAndUpdate(
      { _id: claim._id, status: 'pending' },
      {
        $set: approvalUpdate,
      },
      { returnDocument: 'after' }
    );
    if (!updatedClaim) {
      await Item.updateOne(
        { _id: item._id, approvedClaim: claim._id },
        { $set: { approvedClaim: null } }
      );
      return next(new AppError('This claim was already updated. Refresh and try again.', 409));
    }

    await createNotification({
      user: updatedClaim.claimant,
      kind: 'decision',
      text: `Your claim for "${publicTitle(item)}" was approved.`,
      link: `/claims/${updatedClaim._id}`,
    });

    await recordAudit({
      actor: req.user._id,
      action: 'claim.approve',
      targetType: 'Claim',
      targetId: updatedClaim._id,
      meta: { itemId: item._id, note: updatedClaim.reviewNote },
    });

    const safeClaim = updatedClaim.toObject();
    delete safeClaim.handoverCode;
    return res.json({ claim: safeClaim });
  }

  const updatedClaim = await Claim.findOneAndUpdate(
    { _id: claim._id, status: 'pending' },
    {
      $set: {
        status: 'rejected',
        reviewedBy: req.user._id,
        reviewNote: note.trim(),
        decidedAt: new Date(),
      },
    },
    { returnDocument: 'after' }
  );
  if (!updatedClaim) {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  await refreshItemStatusAfterClaimRemoved(item);

  await createNotification({
    user: updatedClaim.claimant,
    kind: 'decision',
    text: `Your claim for "${publicTitle(item)}" was rejected: ${updatedClaim.reviewNote}`,
    link: `/claims/${updatedClaim._id}`,
  });

  await recordAudit({
    actor: req.user._id,
    action: 'claim.reject',
    targetType: 'Claim',
    targetId: updatedClaim._id,
    meta: { itemId: item._id, note: updatedClaim.reviewNote },
  });

  return res.json({ claim: updatedClaim });
});

export const completeClaim = asyncHandler(async (req, res, next) => {
  const claim = await Claim.findById(req.params.id).select('+handoverCode').populate('item');
  if (!claim) {
    return next(new AppError('Claim not found', 404));
  }

  const item = claim.item;
  if (!item) {
    return next(new AppError('Associated item not found', 404));
  }

  const isAdmin = req.user.role === 'admin';
  const isFinder = item.reporter.toString() === req.user._id.toString();
  const adminOnly = isAdminOnlyItem(item);

  if (adminOnly && !isAdmin) {
    return next(
      new AppError(
        'Only the Security desk can complete handovers for sensitive or desk-held items',
        403
      )
    );
  }
  if (!isFinder && !isAdmin) {
    return next(new AppError('Only the finder or an admin can complete this claim', 403));
  }

  if (claim.status !== 'approved') {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  if (!isAdmin && !adminOnly && claim.handoverCode) {
    const now = Date.now();
    if (claim.handoverLockedUntil && claim.handoverLockedUntil.getTime() > now) {
      return next(
        new AppError('Too many attempts. Try again in 15 minutes.', 429, {
          code: 'Too many attempts. Try again in 15 minutes.',
        })
      );
    }

    const submittedCode = String(req.body?.code || '').trim();
    if (submittedCode !== claim.handoverCode) {
      const priorAttempts =
        claim.handoverLockedUntil && claim.handoverLockedUntil.getTime() <= now
          ? 0
          : claim.handoverAttempts || 0;
      const nextAttempts = priorAttempts + 1;
      const update = { handoverAttempts: nextAttempts };
      if (nextAttempts >= 5) {
        update.handoverLockedUntil = new Date(now + 15 * 60 * 1000);
      } else {
        update.handoverLockedUntil = null;
      }
      await Claim.updateOne({ _id: claim._id, status: 'approved' }, { $set: update });

      return next(
        new AppError("That code doesn't match", 400, {
          code: "That code doesn't match",
        })
      );
    }
  }

  const updatedClaim = await Claim.findOneAndUpdate(
    { _id: claim._id, status: 'approved' },
    {
      $set: { status: 'completed', handoverAttempts: 0, handoverLockedUntil: null },
      $unset: { handoverCode: '' },
    },
    { returnDocument: 'after' }
  );
  if (!updatedClaim) {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  await Item.updateOne(
    { _id: item._id },
    { $set: { status: 'returned', approvedClaim: null } }
  );

  let linkedLostTitle = '';
  if (updatedClaim.lostItem) {
    const linkedLost = await Item.findById(updatedClaim.lostItem).select('title');
    if (linkedLost) {
      linkedLostTitle = linkedLost.title;
    }
    await Item.updateOne(
      { _id: updatedClaim.lostItem, status: { $ne: 'returned' } },
      { $set: { status: 'returned' } }
    );
  }

  const otherPending = await Claim.find({
    item: item._id,
    _id: { $ne: updatedClaim._id },
    status: 'pending',
  });

  if (otherPending.length > 0) {
    await Claim.updateMany(
      { _id: { $in: otherPending.map((c) => c._id) }, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          reviewedBy: req.user._id,
          reviewNote: 'Item was returned to another claimant',
        },
      }
    );

    await notifyMany(
      otherPending.map((c) => ({
        user: c.claimant,
        kind: 'decision',
        text: `Your claim for "${publicTitle(item)}" was closed because the item was returned to another claimant.`,
        link: `/claims/${c._id}`,
      }))
    );
  }

  const displayTitle = publicTitle(item);
  const completionText = linkedLostTitle
    ? `Handover complete: "${displayTitle}" is now marked returned. If this was your lost report ${linkedLostTitle}, it is now closed.`
    : `Handover complete: "${displayTitle}" is now marked returned.`;

  await createNotification({
    user: updatedClaim.claimant,
    kind: 'decision',
    text: completionText,
    link: `/claims/${updatedClaim._id}`,
  });

  await recordAudit({
    actor: req.user._id,
    action: 'claim.complete',
    targetType: 'Claim',
    targetId: updatedClaim._id,
    meta: { itemId: item._id, lostItemId: updatedClaim.lostItem },
  });

  return res.json({ claim: updatedClaim });
});

export const withdrawClaim = asyncHandler(async (req, res, next) => {
  const claim = await Claim.findById(req.params.id).populate('item');
  if (!claim) {
    return next(new AppError('Claim not found', 404));
  }

  if (claim.claimant.toString() !== req.user._id.toString()) {
    return next(new AppError('Only the claimant can withdraw this claim', 403));
  }

  if (!['pending', 'approved'].includes(claim.status)) {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  const wasApproved = claim.status === 'approved';
  const updatedClaim = await Claim.findOneAndUpdate(
    { _id: claim._id, status: { $in: ['pending', 'approved'] } },
    { $set: { status: 'withdrawn' } },
    { returnDocument: 'after' }
  );
  if (!updatedClaim) {
    return next(new AppError('This claim was already updated. Refresh and try again.', 409));
  }

  if (claim.item) {
    if (wasApproved) {
      await Item.updateOne(
        { _id: claim.item._id, approvedClaim: claim._id },
        { $set: { approvedClaim: null } }
      );
    }
    await refreshItemStatusAfterClaimRemoved(claim.item);
  }

  return res.json({ claim: updatedClaim });
});
