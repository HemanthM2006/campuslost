import { getCategory } from '../config/campus.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { processUploadedImages, unlinkUploadedImages } from '../middleware/upload.js';
import { AuditLog } from '../models/AuditLog.js';
import { Claim } from '../models/Claim.js';
import { Flag } from '../models/Flag.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { previewPurgeOldClosedData, purgeOldClosedData } from '../services/expiry.js';
import { findMatchesFor } from '../services/matchService.js';
import { createNotification, notifyMany } from '../services/notify.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAudit } from '../utils/audit.js';
import { generateRefCode } from '../utils/refCode.js';
import { publicTitle, sanitizeUser, serializeItem } from '../utils/serialize.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildDateRange(from, to) {
  if (!from && !to) return null;
  const range = {};
  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) range.$gte = fromDate;
  }
  if (to) {
    const rawTo = String(to);
    const toDate = /^\d{4}-\d{2}-\d{2}$/.test(rawTo)
      ? new Date(`${rawTo}T23:59:59.999Z`)
      : new Date(rawTo);
    if (!Number.isNaN(toDate.getTime())) range.$lte = toDate;
  }
  return Object.keys(range).length > 0 ? range : null;
}

async function enrichAuditLogs(logs) {
  if (!logs.length) return [];

  const itemIds = new Set();
  const claimIds = new Set();
  const flagIds = new Set();
  const userIds = new Set();

  for (const log of logs) {
    const tid = log.targetId?.toString();
    if (!tid) continue;
    if (log.targetType === 'Item') itemIds.add(tid);
    else if (log.targetType === 'Claim') claimIds.add(tid);
    else if (log.targetType === 'Flag') flagIds.add(tid);
    else if (log.targetType === 'User') userIds.add(tid);
  }

  const [itemDocs, claimDocs, flagDocs, userDocs] = await Promise.all([
    itemIds.size ? Item.find({ _id: { $in: [...itemIds] } }).select('refCode title type') : [],
    claimIds.size
      ? Claim.find({ _id: { $in: [...claimIds] } })
          .populate('item', 'refCode title')
          .populate('claimant', 'name')
      : [],
    flagIds.size ? Flag.find({ _id: { $in: [...flagIds] } }).populate('item', 'refCode title') : [],
    userIds.size ? User.find({ _id: { $in: [...userIds] } }).select('name email role') : [],
  ]);

  const itemMap = new Map(itemDocs.map((d) => [d._id.toString(), d]));
  const claimMap = new Map(claimDocs.map((d) => [d._id.toString(), d]));
  const flagMap = new Map(flagDocs.map((d) => [d._id.toString(), d]));
  const userMap = new Map(userDocs.map((d) => [d._id.toString(), d]));

  return logs.map((doc) => {
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
    const tid = obj.targetId?.toString() || '';
    let targetLabel = obj.meta?.refCode || '';

    if (obj.targetType === 'Item') {
      const it = itemMap.get(tid);
      if (it) targetLabel = `${it.refCode} · ${it.title}`;
    } else if (obj.targetType === 'Claim') {
      const cl = claimMap.get(tid);
      if (cl?.item) {
        targetLabel = `${cl.item.refCode} · ${cl.item.title}${
          cl.claimant?.name ? ` (${cl.claimant.name})` : ''
        }`;
      }
    } else if (obj.targetType === 'Flag') {
      const fl = flagMap.get(tid);
      if (fl?.item) targetLabel = `${fl.item.refCode} · ${fl.item.title}`;
    } else if (obj.targetType === 'User') {
      const u = userMap.get(tid);
      if (u) targetLabel = `${u.name} (${u.email})`;
      else if (obj.meta?.email) targetLabel = obj.meta.email;
    }

    return {
      ...obj,
      targetLabel,
    };
  });
}

async function closePendingClaimsForItem(item, actorId, note = 'Closed by admin') {
  const activeClaims = await Claim.find({
    item: item._id,
    status: { $in: ['pending', 'approved'] },
  });
  if (!activeClaims.length) return;

  await Claim.updateMany(
    { _id: { $in: activeClaims.map((c) => c._id) }, status: { $in: ['pending', 'approved'] } },
    {
      $set: {
        status: 'rejected',
        reviewedBy: actorId,
        reviewNote: note,
      },
    }
  );

  await notifyMany(
    activeClaims.map((c) => ({
      user: c.claimant,
      kind: 'decision',
      text: `Your claim for "${publicTitle(item)}" was closed: ${note}.`,
      link: `/claims/${c._id}`,
    }))
  );
}

export const getOverview = asyncHandler(async (req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * MS_PER_DAY);
  const sevenDaysAgo = new Date(Date.now() - 7 * MS_PER_DAY);
  const activeStatuses = ['open', 'matched', 'claim-pending'];

  const [
    totalUsers,
    bannedUsers,
    totalItems,
    openItems,
    openLostItems,
    openFoundItems,
    deskHeldItems,
    returnedItems,
    pendingClaims,
    unresolvedFlags,
    totalMatches,
    topZonesRaw,
    pendingClaimDocs,
    openFlagDocs,
    deskAgingDocs,
    recentAuditRaw,
  ] = await Promise.all([
    User.countDocuments({ role: { $ne: 'admin' } }),
    User.countDocuments({ role: { $ne: 'admin' }, isBanned: true }),
    Item.countDocuments(),
    Item.countDocuments({ status: { $in: activeStatuses }, isHidden: { $ne: true } }),
    Item.countDocuments({
      type: 'lost',
      status: { $in: activeStatuses },
      isHidden: { $ne: true },
    }),
    Item.countDocuments({
      type: 'found',
      status: { $in: activeStatuses },
      isHidden: { $ne: true },
    }),
    Item.countDocuments({
      type: 'found',
      heldAt: 'at-desk',
      status: { $in: activeStatuses },
      isHidden: { $ne: true },
    }),
    Item.countDocuments({ status: 'returned' }),
    Claim.countDocuments({ status: 'pending' }),
    Flag.countDocuments({ resolved: false }),
    Match.countDocuments({ status: { $ne: 'dismissed' } }),
    Item.aggregate([
      { $match: { createdAt: { $gte: thirtyDaysAgo }, isHidden: { $ne: true } } },
      { $group: { _id: '$zone', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 5 },
    ]),
    Claim.find({ status: 'pending' })
      .populate('item', 'title refCode heldAt isSensitive')
      .populate('claimant', 'name email')
      .sort({ createdAt: 1 })
      .limit(20),
    Flag.find({ resolved: false })
      .populate('item', 'title refCode type status')
      .populate('reportedBy', 'name email')
      .sort({ createdAt: 1 })
      .limit(20),
    Item.find({
      type: 'found',
      heldAt: 'at-desk',
      status: { $in: activeStatuses },
      isHidden: { $ne: true },
      $or: [{ createdAt: { $lt: sevenDaysAgo } }, { date: { $lt: sevenDaysAgo } }],
    })
      .populate('reporter', 'name email')
      .sort({ date: 1, createdAt: 1 })
      .limit(20),
    AuditLog.find().populate('actor', 'name email role').sort({ createdAt: -1 }).limit(10),
  ]);

  const topZones = topZonesRaw.map((entry) => ({
    zone: entry._id,
    count: entry.count,
  }));

  const needsAttention = [
    ...pendingClaimDocs.map((claim) => ({
      kind: 'claim',
      id: claim._id,
      itemId: claim.item?._id || null,
      refCode: claim.item?.refCode || '',
      title: claim.item?.title || 'Found item claim',
      detail:
        claim.item?.heldAt === 'at-desk' || claim.item?.isSensitive
          ? 'Security desk claim'
          : 'Claim awaiting review',
      actorName: claim.claimant?.name || 'Student',
      createdAt: claim.createdAt,
    })),
    ...openFlagDocs.map((flag) => ({
      kind: 'flag',
      id: flag._id,
      itemId: flag.item?._id || null,
      refCode: flag.item?.refCode || '',
      title: flag.item?.title || 'Flagged report',
      detail: `Flagged: ${flag.reason}`,
      actorName: flag.reportedBy?.name || 'Reporter',
      createdAt: flag.createdAt,
    })),
    ...deskAgingDocs.map((item) => {
      const oldestTs = Math.min(new Date(item.createdAt).getTime(), new Date(item.date).getTime());
      const ageDays = Math.max(8, Math.floor((Date.now() - oldestTs) / MS_PER_DAY));
      return {
        kind: 'desk-aging',
        id: item._id,
        itemId: item._id,
        refCode: item.refCode,
        title: item.title,
        detail: `At Security desk for ${ageDays} days`,
        actorName: item.reporter?.name || 'Finder',
        createdAt: new Date(oldestTs).toISOString(),
        ageDays,
      };
    }),
  ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const recentActivity = await enrichAuditLogs(recentAuditRaw);

  return res.json({
    totalUsers,
    bannedUsers,
    totalItems,
    openItems,
    openLostItems,
    openFoundItems,
    deskHeldItems,
    deskOver7DaysCount: deskAgingDocs.length,
    returnedItems,
    pendingClaims,
    unresolvedFlags,
    flaggedReports: unresolvedFlags,
    totalMatches,
    topZones,
    needsAttention,
    recentActivity,
  });
});

export const listAdminItems = asyncHandler(async (req, res) => {
  const {
    type,
    category,
    zone,
    status,
    heldAt,
    isSensitive,
    isHidden,
    from,
    to,
    reporter,
    q,
    sortBy = 'createdAt',
    sortDir = 'desc',
  } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));

  const filter = {};
  if (type === 'lost' || type === 'found') filter.type = type;
  if (category) filter.category = category;
  if (zone) filter.zone = zone;
  if (reporter) filter.reporter = reporter;
  if (status === 'active') {
    filter.status = { $in: ['open', 'matched', 'claim-pending'] };
  } else if (status) {
    filter.status = status;
  }
  if (heldAt === 'at-desk' || heldAt === 'with-finder') {
    filter.heldAt = heldAt;
  }
  if (isSensitive === 'true') filter.isSensitive = true;
  if (isSensitive === 'false') filter.isSensitive = false;
  if (isHidden === 'true') filter.isHidden = true;
  if (isHidden === 'false') filter.isHidden = { $ne: true };

  const dateRange = buildDateRange(from, to);
  if (dateRange) filter.date = dateRange;

  if (q && String(q).trim()) {
    const pattern = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [
      { refCode: pattern },
      { title: pattern },
      { description: pattern },
      { color: pattern },
      { brand: pattern },
    ];
  }

  const allowedSortFields = new Set(['refCode', 'title', 'type', 'zone', 'date', 'status', 'createdAt']);
  const safeField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const dir = sortDir === 'asc' ? 1 : -1;
  const sortSpec = { [safeField]: dir, createdAt: -1 };

  const [docs, total] = await Promise.all([
    Item.find(filter)
      .select('+hiddenDetail')
      .populate('reporter', 'name email role')
      .populate('handover.handedOverBy', 'name email')
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  const items = docs.map((doc) => {
    const email = doc.reporter?.email;
    const serialized = serializeItem(doc, req.user, { includeHiddenDetail: true });
    if (serialized.reporter && email) {
      serialized.reporter.email = email;
    }
    return serialized;
  });

  return res.json({
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const getAdminItem = asyncHandler(async (req, res, next) => {
  const doc = await Item.findById(req.params.id)
    .select('+hiddenDetail')
    .populate('reporter', 'name email role usn')
    .populate('handover.handedOverBy', 'name email');

  if (!doc) {
    return next(new AppError('Item not found', 404));
  }

  const [matchesRaw, claimsRaw] = await Promise.all([
    Match.find({ $or: [{ lostItem: doc._id }, { foundItem: doc._id }] })
      .select('+privateScore')
      .populate('lostItem', 'refCode title type status zone floor date')
      .populate('foundItem', 'refCode title type status zone floor date')
      .sort({ score: -1 }),
    Claim.find({ item: doc._id })
      .populate('claimant', 'name email usn')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 }),
  ]);

  const claimIds = claimsRaw.map((c) => c._id);
  const logsRaw = await AuditLog.find({
    $or: [
      { targetType: 'Item', targetId: doc._id },
      ...(claimIds.length ? [{ targetType: 'Claim', targetId: { $in: claimIds } }] : []),
    ],
  })
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(30);

  const item = serializeItem(doc, req.user, { includeHiddenDetail: true });
  if (item.reporter && doc.reporter) {
    item.reporter.email = doc.reporter.email;
    item.reporter.usn = doc.reporter.usn || '';
  }

  return res.json({
    item,
    matches: matchesRaw,
    claims: claimsRaw,
    history: await enrichAuditLogs(logsRaw),
  });
});

export const createWalkInItem = asyncHandler(async (req, res) => {
  const { title, category, description, color, brand, zone, floor, locationDetail, date, hiddenDetail } =
    req.body;

  const rawImages = await processUploadedImages(req.files || [], []);
  const images = rawImages.map((img) => ({
    ...img,
    alt: img.alt || `Photo of ${title.trim()}`,
  }));

  try {
    const parsedDate = new Date(date);
    const refCode = await generateRefCode(parsedDate);
    const cat = getCategory(category);
    const isSensitive = Boolean(cat?.sensitive);

    const created = await Item.create({
      type: 'found',
      refCode,
      title: title.trim(),
      category,
      description: description.trim(),
      color: color?.trim() || '',
      brand: brand?.trim() || '',
      zone,
      floor: floor || undefined,
      locationDetail: locationDetail?.trim() || '',
      date: parsedDate,
      images,
      hiddenDetail: hiddenDetail?.trim() || '',
      isSensitive,
      heldAt: 'at-desk',
      reporter: req.user._id,
    });

    await findMatchesFor(created);

    await recordAudit({
      actor: req.user._id,
      action: 'item.walkin',
      targetType: 'Item',
      targetId: created._id,
      meta: { refCode: created.refCode, category: created.category },
    });

    const fresh = await Item.findById(created._id)
      .select('+hiddenDetail')
      .populate('reporter', 'name email role');

    return res.status(201).json({
      item: serializeItem(fresh, req.user, { includeHiddenDetail: true }),
    });
  } catch (err) {
    await unlinkUploadedImages(rawImages);
    throw err;
  }
});

export const bulkUpdateItems = asyncHandler(async (req, res, next) => {
  const { ids, action } = req.body;
  const items = await Item.find({ _id: { $in: ids } });
  if (!items.length) {
    return next(new AppError('No matching reports found', 404));
  }

  const refCodes = items.map((i) => i.refCode);
  let auditAction = 'item.bulkClose';

  if (action === 'close') {
    await Item.updateMany(
      { _id: { $in: items.map((i) => i._id) } },
      { $set: { status: 'closed', approvedClaim: null } }
    );
    for (const item of items) {
      await closePendingClaimsForItem(item, req.user._id, 'Report closed by admin');
    }
    auditAction = 'item.bulkClose';
  } else {
    const isHidden = action === 'hide';
    await Item.updateMany({ _id: { $in: items.map((i) => i._id) } }, { $set: { isHidden } });
    auditAction = isHidden ? 'item.bulkHide' : 'item.bulkUnhide';
  }

  await recordAudit({
    actor: req.user._id,
    action: auditAction,
    targetType: 'Item',
    targetId: items[0]._id,
    meta: { count: items.length, refCodes },
  });

  return res.json({ updatedCount: items.length });
});

export const updateItemStatus = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id).select('+hiddenDetail');
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  const prevStatus = item.status;
  item.status = req.body.status;
  if (item.status === 'closed' || item.status === 'returned') {
    item.approvedClaim = null;
  }
  await item.save();

  if (item.status === 'closed') {
    await closePendingClaimsForItem(item, req.user._id, 'Report closed by admin');
  }

  await recordAudit({
    actor: req.user._id,
    action: item.status === 'closed' ? 'item.close' : 'item.status',
    targetType: 'Item',
    targetId: item._id,
    meta: { refCode: item.refCode, from: prevStatus, to: item.status },
  });

  return res.json({
    item: serializeItem(item, req.user, { includeHiddenDetail: true }),
  });
});

export const toggleItemHidden = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id).select('+hiddenDetail');
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  item.isHidden =
    req.body.isHidden !== undefined ? Boolean(req.body.isHidden) : !item.isHidden;
  await item.save();

  await recordAudit({
    actor: req.user._id,
    action: item.isHidden ? 'item.hide' : 'item.unhide',
    targetType: 'Item',
    targetId: item._id,
    meta: { refCode: item.refCode, isHidden: item.isHidden },
  });

  return res.json({
    item: serializeItem(item, req.user, { includeHiddenDetail: true }),
  });
});

export const markDeskHandover = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id).select('+hiddenDetail');
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  if (item.type !== 'found' || item.heldAt !== 'at-desk') {
    return next(new AppError('Only items held at the Security desk can be marked handed over', 400));
  }

  if (item.status === 'returned') {
    return next(new AppError('Item is already marked returned', 400));
  }

  const collectorUsn = String(req.body.collectorUsn || '').trim();
  const handedOverAt = new Date();

  const approvedClaim = await Claim.findOne({ item: item._id, status: 'approved' });
  if (approvedClaim) {
    approvedClaim.status = 'completed';
    await approvedClaim.save();

    if (approvedClaim.lostItem) {
      await Item.updateOne(
        { _id: approvedClaim.lostItem, status: { $ne: 'returned' } },
        { $set: { status: 'returned' } }
      );
    }

    await createNotification({
      user: approvedClaim.claimant,
      kind: 'decision',
      text: `Handover complete at the Security desk: "${publicTitle(item)}" is now marked returned.`,
      link: `/claims/${approvedClaim._id}`,
    });
  }

  await closePendingClaimsForItem(item, req.user._id, 'Item was handed over at the Security desk');

  item.status = 'returned';
  item.approvedClaim = null;
  item.handover = {
    collectorUsn,
    idVerified: true,
    handedOverBy: req.user._id,
    handedOverAt,
  };
  await item.save();

  await recordAudit({
    actor: req.user._id,
    action: 'item.handover',
    targetType: 'Item',
    targetId: item._id,
    meta: {
      refCode: item.refCode,
      collectorUsn,
      handedOverByName: req.user.name,
      handedOverAt,
      completedClaimId: approvedClaim?._id || null,
    },
  });

  await item.populate('handover.handedOverBy', 'name email');

  return res.json({
    item: serializeItem(item, req.user, { includeHiddenDetail: true }),
  });
});

export const listAdminClaims = asyncHandler(async (req, res) => {
  const docs = await Claim.find()
    .populate({
      path: 'item',
      select: '+hiddenDetail',
      populate: { path: 'reporter', select: 'name email role' },
    })
    .populate('lostItem', 'title refCode status')
    .populate('claimant', 'name email role usn')
    .populate('reviewedBy', 'name email role')
    .sort({ createdAt: -1 });

  const priority = { pending: 0, approved: 1, completed: 2, rejected: 3, withdrawn: 4 };
  docs.sort((a, b) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9));

  const claims = docs.map((doc) => {
    const obj = doc.toObject();
    obj.item = serializeItem(doc.item, req.user, { includeHiddenDetail: true });
    return obj;
  });

  return res.json({ claims });
});

export const getAdminClaim = asyncHandler(async (req, res, next) => {
  const doc = await Claim.findById(req.params.id)
    .populate({
      path: 'item',
      select: '+hiddenDetail',
      populate: { path: 'reporter', select: 'name email role' },
    })
    .populate('lostItem', 'title refCode status')
    .populate('claimant', 'name email role usn')
    .populate('reviewedBy', 'name email role')
    .populate('messages.sender', 'name role');

  if (!doc) {
    return next(new AppError('Claim not found', 404));
  }

  const claim = doc.toObject();
  claim.item = serializeItem(doc.item, req.user, { includeHiddenDetail: true });
  return res.json({ claim });
});

export const listFlags = asyncHandler(async (req, res) => {
  const flags = await Flag.find()
    .populate('item', 'title refCode type status isHidden')
    .populate('reportedBy', 'name email role')
    .sort({ resolved: 1, createdAt: 1 });

  return res.json({ flags });
});

export const updateFlag = asyncHandler(async (req, res, next) => {
  const flag = await Flag.findById(req.params.id);
  if (!flag) {
    return next(new AppError('Flag not found', 404));
  }

  flag.resolved = req.body.resolved !== undefined ? Boolean(req.body.resolved) : true;
  await flag.save();

  await recordAudit({
    actor: req.user._id,
    action: flag.resolved ? 'flag.resolve' : 'flag.reopen',
    targetType: 'Flag',
    targetId: flag._id,
    meta: { itemId: flag.item },
  });

  return res.json({ flag });
});

export const listUsers = asyncHandler(async (req, res) => {
  const [users, countRows] = await Promise.all([
    User.find().select('-passwordHash').sort({ createdAt: -1 }),
    Item.aggregate([{ $group: { _id: '$reporter', count: { $sum: 1 } } }]),
  ]);

  const countMap = new Map(countRows.map((r) => [String(r._id), r.count]));
  const primaryEmail = (env.ADMIN_EMAIL || '').toLowerCase();

  return res.json({
    users: users.map((u) => ({
      ...sanitizeUser(u),
      reportsCount: countMap.get(u._id.toString()) || 0,
      isPrimaryAdmin: u.email.toLowerCase() === primaryEmail,
    })),
  });
});

export const updateUser = asyncHandler(async (req, res, next) => {
  if (req.params.id === req.user._id.toString()) {
    return next(new AppError('Admins cannot modify their own account', 400));
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('User not found', 404));
  }

  if (user.email.toLowerCase() === (env.ADMIN_EMAIL || '').toLowerCase()) {
    return next(new AppError('Fixed admin account cannot be modified here', 403));
  }

  const changes = {};
  let auditAction = 'user.update';

  if (req.body.isBanned !== undefined) {
    user.isBanned = Boolean(req.body.isBanned);
    changes.isBanned = user.isBanned;
    auditAction = user.isBanned ? 'user.disable' : 'user.enable';
    if (user.isBanned) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
  }
  if (req.body.role !== undefined && ['student', 'staff'].includes(req.body.role)) {
    user.role = req.body.role;
    changes.role = user.role;
  }

  await user.save();

  await recordAudit({
    actor: req.user._id,
    action: auditAction,
    targetType: 'User',
    targetId: user._id,
    meta: { name: user.name, email: user.email, ...changes },
  });

  return res.json({ user: sanitizeUser(user) });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { action, q } = req.query;
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));

  const filter = {};
  if (action && String(action).trim()) {
    filter.action = new RegExp(`^${escapeRegex(String(action).trim())}`);
  }

  if (q && String(q).trim()) {
    const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
    const matchedUsers = await User.find({
      $or: [{ name: regex }, { email: regex }],
    })
      .select('_id')
      .lean();
    const actorIds = matchedUsers.map((u) => u._id);

    const orClauses = [
      { action: regex },
      { targetType: regex },
      { 'meta.refCode': regex },
      { 'meta.refCodes': regex },
      { 'meta.category': regex },
      { 'meta.name': regex },
      { 'meta.email': regex },
      { 'meta.collectorUsn': regex },
      { 'meta.note': regex },
    ];
    if (actorIds.length > 0) {
      orClauses.unshift({ actor: { $in: actorIds } });
    }
    filter.$or = orClauses;
  }

  const total = await AuditLog.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / limit));
  const rawLogs = await AuditLog.find(filter)
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const logs = await enrichAuditLogs(rawLogs);

  return res.json({
    logs,
    total,
    page,
    pages,
  });
});

export const getPurgePreview = asyncHandler(async (req, res) => {
  const preview = await previewPurgeOldClosedData();
  return res.json(preview);
});

export const purgeClosedData = asyncHandler(async (req, res) => {
  const result = await purgeOldClosedData();

  await recordAudit({
    actor: req.user._id,
    action: 'system.purgeClosed',
    targetType: 'User',
    targetId: req.user._id,
    meta: result,
  });

  return res.json(result);
});
