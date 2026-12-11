import { CATEGORIES, DESK, FLOORS, ZONES } from '../config/campus.js';
import { env } from '../config/env.js';
import { Item } from '../models/Item.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMeta = asyncHandler(async (req, res) => {
  return res.json({
    categories: CATEGORIES,
    zones: ZONES,
    floors: FLOORS,
    desk: DESK,
    passwordResetEnabled: !env.IS_PROD || env.SMTP_CONFIGURED,
    directPasswordReset: env.NODE_ENV === 'development' && !env.IS_PROD && !env.SMTP_CONFIGURED,
  });
});

export const getPublicStats = asyncHandler(async (req, res) => {
  const [returnedTotal, openFound, openLost, firstItem] = await Promise.all([
    Item.countDocuments({ status: 'returned' }),
    Item.countDocuments({ type: 'found', status: { $in: ['open', 'matched', 'claim-pending'] } }),
    Item.countDocuments({ type: 'lost', status: { $in: ['open', 'matched', 'claim-pending'] } }),
    Item.findOne().sort({ createdAt: 1 }).select('createdAt').lean(),
  ]);

  return res.json({
    returnedTotal,
    openFound,
    openLost,
    since: firstItem ? firstItem.createdAt : null,
  });
});
