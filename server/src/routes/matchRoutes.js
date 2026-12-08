import { Router } from 'express';
import { param } from 'express-validator';
import { dismissMatch, getDemoMatch, getMyMatches } from '../controllers/matchController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.get('/matches/mine', requireAuth, getMyMatches);
router.post(
  '/matches/:id/dismiss',
  requireAuth,
  [param('id').isMongoId().withMessage('Invalid match id')],
  validate,
  dismissMatch
);
router.get('/demo/match', getDemoMatch);

export default router;
