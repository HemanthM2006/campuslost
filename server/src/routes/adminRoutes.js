import { Router } from 'express';
import { body, param } from 'express-validator';
import { CATEGORIES, FLOORS, ZONES, getZone } from '../config/campus.js';
import {
  bulkUpdateItems,
  createWalkInItem,
  getAdminClaim,
  getAdminItem,
  getOverview,
  getPurgePreview,
  listAdminClaims,
  listAdminItems,
  listAuditLogs,
  listFlags,
  listUsers,
  markDeskHandover,
  purgeClosedData,
  toggleItemHidden,
  updateFlag,
  updateItemStatus,
  updateUser,
} from '../controllers/adminController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { uploadItemImages } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const categoryIds = CATEGORIES.map((c) => c.id);
const zoneIds = ZONES.map((z) => z.id);
const floorIds = FLOORS.map((f) => f.id);

router.use(requireAuth, requireAdmin);

router.get('/overview', getOverview);
router.get('/items', listAdminItems);
router.post(
  '/items/walk-in',
  uploadItemImages,
  [
    body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 80 }),
    body('category').isIn(categoryIds).withMessage('Invalid category'),
    body('description')
      .trim()
      .notEmpty()
      .withMessage('Description is required')
      .isLength({ max: 1000 }),
    body('color').optional().trim().isLength({ max: 40 }),
    body('brand').optional().trim().isLength({ max: 60 }),
    body('zone').isIn(zoneIds).withMessage('Invalid zone'),
    body('floor')
      .optional({ values: 'falsy' })
      .isIn(floorIds)
      .withMessage('Invalid floor')
      .custom((value, { req }) => {
        const zoneObj = getZone(req.body.zone);
        if (zoneObj && !zoneObj.indoor) {
          throw new Error('Floor is only allowed for indoor zones');
        }
        return true;
      }),
    body('locationDetail')
      .optional()
      .trim()
      .isLength({ max: 120 })
      .custom((value, { req }) => {
        if (req.body.zone === 'other' && (!value || !value.trim())) {
          throw new Error('Location detail is required when zone is other');
        }
        return true;
      }),
    body('date')
      .notEmpty()
      .withMessage('Date is required')
      .isISO8601()
      .withMessage('Date must be a valid ISO date')
      .custom((value) => {
        if (new Date(value).getTime() > Date.now() + 5 * 60 * 1000) {
          throw new Error('Date cannot be in the future');
        }
        return true;
      }),
    body('hiddenDetail').optional().trim().isLength({ max: 300 }),
  ],
  validate,
  createWalkInItem
);
router.post(
  '/items/bulk',
  [
    body('ids').isArray({ min: 1, max: 50 }).withMessage('Select at least one report'),
    body('ids.*').isMongoId().withMessage('Invalid item id in selection'),
    body('action')
      .isIn(['close', 'hide', 'unhide'])
      .withMessage('Bulk action must be close, hide, or unhide'),
  ],
  validate,
  bulkUpdateItems
);
router.get(
  '/items/:id',
  [param('id').isMongoId().withMessage('Invalid item id')],
  validate,
  getAdminItem
);
router.patch(
  '/items/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('status')
      .isIn(['open', 'matched', 'claim-pending', 'returned', 'closed', 'expired'])
      .withMessage('Invalid status'),
  ],
  validate,
  updateItemStatus
);
router.patch(
  '/items/:id/hide',
  [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('isHidden').optional().isBoolean().withMessage('isHidden must be a boolean'),
  ],
  validate,
  toggleItemHidden
);
router.post(
  '/items/:id/handover',
  [
    param('id').isMongoId().withMessage('Invalid item id'),
    body('collectorUsn')
      .trim()
      .notEmpty()
      .withMessage("Collector's USN is required")
      .isLength({ max: 40 })
      .withMessage('Collector USN must be 40 characters or fewer'),
    body('idVerified')
      .custom((value) => value === true)
      .withMessage('Confirm college ID verification before handover'),
  ],
  validate,
  markDeskHandover
);
router.get('/claims', listAdminClaims);
router.get(
  '/claims/:id',
  [param('id').isMongoId().withMessage('Invalid claim id')],
  validate,
  getAdminClaim
);
router.get('/flags', listFlags);
router.patch(
  '/flags/:id',
  [
    param('id').isMongoId().withMessage('Invalid flag id'),
    body('resolved').optional().isBoolean().withMessage('resolved must be a boolean'),
  ],
  validate,
  updateFlag
);
router.get('/users', listUsers);
router.patch(
  '/users/:id',
  [
    param('id').isMongoId().withMessage('Invalid user id'),
    body('isBanned').optional().isBoolean().withMessage('isBanned must be a boolean'),
    body('role')
      .optional()
      .isIn(['student', 'staff', 'admin'])
      .withMessage('Role must be student, staff, or admin'),
  ],
  validate,
  updateUser
);
router.get('/audit', listAuditLogs);
router.get('/purge-preview', getPurgePreview);
router.post(
  '/purge-closed',
  [
    body('confirmText')
      .custom((v) => String(v || '').trim() === 'PURGE')
      .withMessage('Type PURGE to confirm deleting old closed records'),
  ],
  validate,
  purgeClosedData
);

export default router;
