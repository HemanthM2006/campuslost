import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  addClaimMessage,
  completeClaim,
  createClaim,
  decideClaim,
  getClaim,
  getIncomingClaims,
  getMyClaims,
  withdrawClaim,
} from '../controllers/claimController.js';
import { requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  writeLimiter,
  [
    body().custom((_, { req }) => {
      const id = req.body.item || req.body.itemId;
      if (!id) throw new Error('Found item id is required');
      return true;
    }),
    body('item').optional().isMongoId().withMessage('Invalid item id'),
    body('itemId').optional().isMongoId().withMessage('Invalid item id'),
    body('lostItem').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid lostItem id'),
    body('lostItemId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid lostItem id'),
    body('answers.identifyingDetails')
      .trim()
      .notEmpty()
      .withMessage('Identifying details are required')
      .isLength({ max: 1000 }),
    body('answers.whereLost')
      .trim()
      .notEmpty()
      .withMessage('Where lost is required')
      .isLength({ max: 300 }),
    body('answers.whenLost')
      .trim()
      .notEmpty()
      .withMessage('When lost is required')
      .isLength({ max: 200 }),
  ],
  validate,
  createClaim
);

router.get('/mine', requireAuth, getMyClaims);
router.get('/incoming', requireAuth, getIncomingClaims);
router.get(
  '/:id',
  requireAuth,
  [param('id').isMongoId().withMessage('Invalid claim id')],
  validate,
  getClaim
);
router.post(
  '/:id/messages',
  requireAuth,
  writeLimiter,
  [
    param('id').isMongoId().withMessage('Invalid claim id'),
    body('body').trim().notEmpty().withMessage('Message body is required').isLength({ max: 1000 }),
  ],
  validate,
  addClaimMessage
);
router.post(
  '/:id/decision',
  requireAuth,
  [
    param('id').isMongoId().withMessage('Invalid claim id'),
    body('decision').isIn(['approve', 'reject']).withMessage('Decision must be approve or reject'),
    body('note').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  decideClaim
);
router.post(
  '/:id/complete',
  requireAuth,
  [
    param('id').isMongoId().withMessage('Invalid claim id'),
    body('code').optional().isString().trim().isLength({ max: 12 }),
  ],
  validate,
  completeClaim
);
router.post(
  '/:id/withdraw',
  requireAuth,
  [param('id').isMongoId().withMessage('Invalid claim id')],
  validate,
  withdrawClaim
);

export default router;
