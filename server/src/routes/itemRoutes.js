import { Router } from 'express';
import { body, param } from 'express-validator';
import { CATEGORIES, FLOORS, ZONES, getZone } from '../config/campus.js';
import {
  closeItem,
  createItem,
  getItem,
  listItems,
  listMyItems,
  updateItem,
} from '../controllers/itemController.js';
import { getItemMatches } from '../controllers/matchController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { writeLimiter } from '../middleware/rateLimits.js';
import { uploadItemImages } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const categoryIds = CATEGORIES.map((c) => c.id);
const zoneIds = ZONES.map((z) => z.id);
const floorIds = FLOORS.map((f) => f.id);

const createItemValidators = [
  body('type').isIn(['lost', 'found']).withMessage('Type must be lost or found'),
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
  body('heldAt').optional().isIn(['with-finder', 'at-desk']).withMessage('Invalid heldAt value'),
  body('forLost')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid lost item id')
    .custom((value, { req }) => {
      if (value && req.body.type !== 'found') {
        throw new Error('forLost is only allowed for found reports');
      }
      return true;
    }),
];

const updateItemValidators = [
  param('id').isMongoId().withMessage('Invalid item id'),
  body('title').optional().trim().notEmpty().isLength({ max: 80 }),
  body('category').optional().isIn(categoryIds).withMessage('Invalid category'),
  body('description').optional().trim().notEmpty().isLength({ max: 1000 }),
  body('color').optional().trim().isLength({ max: 40 }),
  body('brand').optional().trim().isLength({ max: 60 }),
  body('zone').optional().isIn(zoneIds).withMessage('Invalid zone'),
  body('floor')
    .optional({ values: 'falsy' })
    .isIn(floorIds)
    .withMessage('Invalid floor')
    .custom((value, { req }) => {
      if (req.body.zone) {
        const zoneObj = getZone(req.body.zone);
        if (zoneObj && !zoneObj.indoor) {
          throw new Error('Floor is only allowed for indoor zones');
        }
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
    .optional()
    .isISO8601()
    .withMessage('Date must be a valid ISO date')
    .custom((value) => {
      if (new Date(value).getTime() > Date.now() + 5 * 60 * 1000) {
        throw new Error('Date cannot be in the future');
      }
      return true;
    }),
  body('hiddenDetail').optional().trim().isLength({ max: 300 }),
  body('heldAt').optional().isIn(['with-finder', 'at-desk']).withMessage('Invalid heldAt value'),
  body('forLost')
    .optional({ values: 'falsy' })
    .isMongoId()
    .withMessage('Invalid lost item id')
    .custom((value, { req }) => {
      if (value && req.body.type !== 'found') {
        throw new Error('forLost is only allowed for found reports');
      }
      return true;
    }),
];

router.get('/', optionalAuth, listItems);
router.get('/mine', requireAuth, listMyItems);
router.get('/:id', optionalAuth, [param('id').isMongoId().withMessage('Invalid item id')], validate, getItem);
router.post('/', requireAuth, writeLimiter, uploadItemImages, createItemValidators, validate, createItem);
router.patch('/:id', requireAuth, updateItemValidators, validate, updateItem);
router.post(
  '/:id/close',
  requireAuth,
  [param('id').isMongoId().withMessage('Invalid item id')],
  validate,
  closeItem
);
router.get(
  '/:id/matches',
  requireAuth,
  [param('id').isMongoId().withMessage('Invalid item id')],
  validate,
  getItemMatches
);

export default router;
