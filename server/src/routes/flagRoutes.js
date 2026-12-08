import { Router } from 'express';
import { body, param } from 'express-validator';
import { createFlag } from '../controllers/flagController.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post(
  '/items/:id/flag',
  requireAuth,
  writeLimiter,
  [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('reason')
      .isIn(['spam', 'false-claim', 'inappropriate', 'other'])
      .withMessage('Invalid flag reason'),
    body('note').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  createFlag
);

export default router;
