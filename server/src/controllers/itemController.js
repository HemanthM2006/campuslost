import { Item } from '../models/Item.js';
import { Claim } from '../models/Claim.js';
import { getCategory } from '../config/campus.js';
import { AppError } from '../middleware/errorHandler.js';
import { processUploadedImages, unlinkUploadedImages } from '../middleware/upload.js';
import { findMatchesFor } from '../services/matchService.js';
import { createNotification, notifyMany } from '../services/notify.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { recordAudit } from '../utils/audit.js';
import { generateRefCode } from '../utils/refCode.js';
import { serializeItem } from '../utils/serialize.js';

const DEFAULT_PUBLIC_STATUSES = ['open', 'matched', 'claim-pending'];

export const listItems = asyncHandler(async (req, res) => {
  const {
    type,
    category,
    zone,
    from,
    to,
    q,
    status,
    sort = 'newest',
  } = req.query;

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(30, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));

  const filter = { isHidden: { $ne: true } };
  if (type === 'lost' || type === 'found') filter.type = type;
  if (category) filter.category = category;
  if (zone) filter.zone = zone;

  const isAdmin = req.user?.role === 'admin';
  if (status) {
    const rawStatuses = String(status)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const statuses = isAdmin
      ? rawStatuses
      : rawStatuses.filter((s) => DEFAULT_PUBLIC_STATUSES.includes(s));
    filter.status = {
      $in: statuses.length > 0 ? statuses : DEFAULT_PUBLIC_STATUSES,
    };
  } else {
    filter.status = { $in: DEFAULT_PUBLIC_STATUSES };
  }

  if (from || to) {
    filter.date = {};
    if (from) {
      const fromDate = new Date(from);
      if (!Number.isNaN(fromDate.getTime())) {
        filter.date.$gte = fromDate;
      }
    }
    if (to) {
      const rawTo = String(to);
      const toDate = /^\d{4}-\d{2}-\d{2}$/.test(rawTo)
        ? new Date(`${rawTo}T23:59:59.999Z`)
        : new Date(rawTo);
      if (!Number.isNaN(toDate.getTime())) {
        filter.date.$lte = toDate;
      }
    }
    if (Object.keys(filter.date).length === 0) delete filter.date;
  }

  if (q && String(q).trim()) {
    filter.$text = { $search: String(q).trim() };
  }

  const sortSpec = sort === 'oldest' ? { date: 1, createdAt: 1 } : { date: -1, createdAt: -1 };

  const [docs, total] = await Promise.all([
    Item.find(filter)
      .populate('reporter', 'name role')
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  const items = docs.map((doc) => serializeItem(doc, req.user));
  const pages = Math.max(1, Math.ceil(total / limit));

  return res.json({ items, total, page, pages });
});

export const listMyItems = asyncHandler(async (req, res) => {
  const docs = await Item.find({ reporter: req.user._id })
    .select('+hiddenDetail')
    .populate('reporter', 'name role')
    .sort({ createdAt: -1 });

  const items = docs.map((doc) =>
    serializeItem(doc, req.user, { includeHiddenDetail: true })
  );
  return res.json({ items });
});

export const getItem = asyncHandler(async (req, res, next) => {
  const doc = await Item.findById(req.params.id)
    .select('+hiddenDetail')
    .populate('reporter', 'name role');

  if (!doc) {
    return next(new AppError('Item not found', 404));
  }

  const viewerId = req.user?._id ? req.user._id.toString() : null;
  const reporterId = doc.reporter?._id ? doc.reporter._id.toString() : doc.reporter?.toString();
  const canViewHidden = Boolean(req.user?.role === 'admin' || (viewerId && viewerId === reporterId));
  if (doc.isHidden && !canViewHidden) {
    return next(new AppError('Item not found', 404));
  }

  return res.json({
    item: serializeItem(doc, req.user, { includeHiddenDetail: true }),
  });
});

export const createItem = asyncHandler(async (req, res) => {
  const {
    type,
    title,
    category,
    description,
    color,
    brand,
    zone,
    floor,
    locationDetail,
    date,
    hiddenDetail,
    heldAt,
    imageAlts,
  } = req.body;

  const alts = Array.isArray(imageAlts)
    ? imageAlts
    : typeof imageAlts === 'string'
    ? [imageAlts]
    : [];
  const rawImages = await processUploadedImages(req.files || [], alts);
  const images = rawImages.map((img) => ({
    ...img,
    alt: img.alt || `Photo of ${title.trim()}`,
  }));

  const parsedDate = new Date(date);
  const refCode = await generateRefCode(parsedDate);
  const cat = getCategory(category);
  const isSensitive = Boolean(cat?.sensitive);

  const itemData = {
    type,
    refCode,
    title,
    category,
    description,
    color: color || '',
    brand: brand || '',
    zone,
    floor: floor || undefined,
    locationDetail: locationDetail || '',
    date: parsedDate,
    images,
    isSensitive,
    reporter: req.user._id,
  };

  if (type === 'found') {
    itemData.hiddenDetail = hiddenDetail || '';
    itemData.heldAt = isSensitive ? 'at-desk' : heldAt || 'with-finder';
  }

  try {
    const created = await Item.create(itemData);
    await findMatchesFor(created);

    const fresh = await Item.findById(created._id)
      .select('+hiddenDetail')
      .populate('reporter', 'name role');

    return res.status(201).json({
      item: serializeItem(fresh, req.user, { includeHiddenDetail: true }),
    });
  } catch (err) {
    await unlinkUploadedImages(rawImages);
    throw err;
  }
});

export const updateItem = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id).select('+hiddenDetail');
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  if (item.reporter.toString() !== req.user._id.toString()) {
    return next(new AppError('Only the reporter can edit this item', 403));
  }

  if (!['open', 'matched'].includes(item.status)) {
    return next(new AppError('Item can only be edited while open or matched', 400));
  }

  const editableFields = [
    'title',
    'category',
    'description',
    'color',
    'brand',
    'zone',
    'floor',
    'locationDetail',
    'date',
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      if (field === 'date') {
        item.date = new Date(req.body.date);
      } else if (field === 'floor') {
        item.floor = req.body.floor || undefined;
      } else {
        item[field] = req.body[field];
      }
    }
  }

  if (item.type === 'found') {
    if (req.body.hiddenDetail !== undefined) {
      item.hiddenDetail = req.body.hiddenDetail;
    }
    if (req.body.heldAt !== undefined) {
      item.heldAt = req.body.heldAt;
    }
  }

  await item.save();
  await findMatchesFor(item);

  const fresh = await Item.findById(item._id)
    .select('+hiddenDetail')
    .populate('reporter', 'name role');

  return res.json({
    item: serializeItem(fresh, req.user, { includeHiddenDetail: true }),
  });
});

export const closeItem = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id)
    .select('+hiddenDetail')
    .populate('reporter', 'name role');

  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  const reporterId = item.reporter._id ? item.reporter._id.toString() : item.reporter.toString();
  const isOwner = reporterId === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    return next(new AppError('Not authorized to close this item', 403));
  }

  if (['returned', 'closed'].includes(item.status)) {
    return next(new AppError(`Item is already ${item.status}`, 400));
  }

  item.status = 'closed';
  item.approvedClaim = null;
  await item.save();

  const claimsToClose = await Claim.find({
    item: item._id,
    status: { $in: ['pending', 'approved'] },
  });
  if (claimsToClose.length > 0) {
    await Claim.updateMany(
      {
        _id: { $in: claimsToClose.map((c) => c._id) },
        status: { $in: ['pending', 'approved'] },
      },
      {
        $set: {
          status: 'rejected',
          reviewedBy: req.user._id,
          reviewNote: 'Report was closed',
        },
      }
    );
    await notifyMany(
      claimsToClose.map((c) => ({
        user: c.claimant,
        kind: 'decision',
        text: `Your claim on "${item.title}" was closed because the report was closed.`,
        link: `/claims/${c._id}`,
      }))
    );
  }

  if (isAdmin) {
    await recordAudit({
      actor: req.user._id,
      action: 'item.close',
      targetType: 'Item',
      targetId: item._id,
      meta: { refCode: item.refCode },
    });
  }

  return res.json({
    item: serializeItem(item, req.user, { includeHiddenDetail: true }),
  });
});
