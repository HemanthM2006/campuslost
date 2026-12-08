import { Flag } from '../models/Flag.js';
import { Item } from '../models/Item.js';
import { AppError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createFlag = asyncHandler(async (req, res, next) => {
  const item = await Item.findById(req.params.id);
  if (!item) {
    return next(new AppError('Item not found', 404));
  }

  const flag = await Flag.create({
    item: item._id,
    reportedBy: req.user._id,
    reason: req.body.reason,
    note: req.body.note ? req.body.note.trim() : '',
  });

  return res.status(201).json({ flag });
});
