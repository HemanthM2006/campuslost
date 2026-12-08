import { env } from '../config/env.js';
import { Claim } from '../models/Claim.js';
import { Flag } from '../models/Flag.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { notifyMany } from './notify.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export async function expireOldItems() {
  const cutoff = new Date(Date.now() - env.RETENTION_DAYS * MS_PER_DAY);
  const expiredItems = await Item.find({
    status: { $in: ['open', 'matched'] },
    createdAt: { $lt: cutoff },
  }).select('_id title reporter');

  if (!expiredItems.length) return 0;

  const ids = expiredItems.map((item) => item._id);
  await Item.updateMany({ _id: { $in: ids } }, { $set: { status: 'expired' } });

  const notifications = expiredItems.map((item) => ({
    user: item.reporter,
    kind: 'system',
    text: `Your report "${item.title}" has expired after ${env.RETENTION_DAYS} days.`,
    link: `/items/${item._id}`,
  }));

  await notifyMany(notifications);
  return expiredItems.length;
}

export async function previewPurgeOldClosedData() {
  const cutoff = new Date(Date.now() - 365 * MS_PER_DAY);
  const oldItems = await Item.find({
    status: { $in: ['closed', 'expired', 'returned'] },
    updatedAt: { $lt: cutoff },
  }).select('_id');

  const ids = oldItems.map((i) => i._id);
  if (!ids.length) {
    return { itemsCount: 0, claimsCount: 0, matchesCount: 0, flagsCount: 0, totalRecords: 0 };
  }

  const [claimsCount, matchesCount, flagsCount] = await Promise.all([
    Claim.countDocuments({ item: { $in: ids } }),
    Match.countDocuments({ $or: [{ lostItem: { $in: ids } }, { foundItem: { $in: ids } }] }),
    Flag.countDocuments({ item: { $in: ids } }),
  ]);

  return {
    itemsCount: ids.length,
    claimsCount,
    matchesCount,
    flagsCount,
    totalRecords: ids.length + claimsCount + matchesCount + flagsCount,
  };
}

export async function purgeOldClosedData() {
  const cutoff = new Date(Date.now() - 365 * MS_PER_DAY);
  const oldItems = await Item.find({
    status: { $in: ['closed', 'expired', 'returned'] },
    updatedAt: { $lt: cutoff },
  }).select('_id');

  if (!oldItems.length) {
    return { deletedItems: 0, deletedClaims: 0, deletedMatches: 0, deletedFlags: 0 };
  }

  const ids = oldItems.map((i) => i._id);
  const [claimRes, matchRes, flagRes] = await Promise.all([
    Claim.deleteMany({ item: { $in: ids } }),
    Match.deleteMany({ $or: [{ lostItem: { $in: ids } }, { foundItem: { $in: ids } }] }),
    Flag.deleteMany({ item: { $in: ids } }),
  ]);
  const res = await Item.deleteMany({ _id: { $in: ids } });
  return {
    deletedItems: res.deletedCount || 0,
    deletedClaims: claimRes.deletedCount || 0,
    deletedMatches: matchRes.deletedCount || 0,
    deletedFlags: flagRes.deletedCount || 0,
  };
}

export function startExpiryJob() {
  expireOldItems().catch((err) => {
    console.error('Expiry job error:', err.message);
  });

  const timer = setInterval(() => {
    expireOldItems().catch((err) => {
      console.error('Expiry job error:', err.message);
    });
  }, MS_PER_DAY);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  return timer;
}
