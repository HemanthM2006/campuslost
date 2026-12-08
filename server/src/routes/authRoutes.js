import { Router } from 'express';
import { body } from 'express-validator';
import {
  adminLogin,
  deleteMe,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetPassword,
} from '../controllers/authController.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { adminAuthLimiter, authLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';

const router = Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password')
      .isString()
      .isLength({ min: 8, max: 72 })
      .withMessage('Password must be 8 to 72 characters'),
    body('acceptTerms')
      .custom((val) => val === true || val === 'true')
      .withMessage('You must accept the terms'),
    body('role').optional().isIn(['student', 'staff']).withMessage('Role must be student or staff'),
    body('usn').optional().isString().isLength({ max: 40 }),
    body('phone').optional().isString().isLength({ max: 30 }),
  ],
  validate,
  register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.post(
  '/admin/login',
  adminAuthLimiter,
  [
    body('email').trim().isEmail().withMessage('Valid email is required'),
    body('password').isString().notEmpty().withMessage('Password is required'),
  ],
  validate,
  adminLogin
);

router.post('/logout', logout);
router.post(
  '/forgot-password',
  authLimiter,
  [body('email').trim().isEmail().withMessage('Valid email is required')],
  validate,
  forgotPassword
);
router.post(
  '/reset-password',
  authLimiter,
  [
    body('token').trim().notEmpty().withMessage('Reset token is required'),
    body('password')
      .isString()
      .isLength({ min: 8, max: 72 })
      .withMessage('Password must be 8 to 72 characters'),
  ],
  validate,
  resetPassword
);
router.get('/me', optionalAuth, me);
router.delete('/me', requireAuth, deleteMe);

export default router;
