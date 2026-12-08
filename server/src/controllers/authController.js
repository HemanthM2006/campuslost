import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Claim } from '../models/Claim.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { notifyMany } from '../services/notify.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sanitizeUser } from '../utils/serialize.js';

function setAuthCookie(res, user) {
  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export const register = asyncHandler(async (req, res, next) => {
  const { name, email, password, acceptTerms, usn, phone, role } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  if (env.ALLOWED_EMAIL_DOMAIN) {
    const requiredSuffix = env.ALLOWED_EMAIL_DOMAIN.startsWith('@')
      ? env.ALLOWED_EMAIL_DOMAIN
      : `@${env.ALLOWED_EMAIL_DOMAIN}`;
    if (!normalizedEmail.endsWith(requiredSuffix)) {
      return next(
        new AppError('Email domain is not allowed', 400, {
          email: `Email must end with ${requiredSuffix}`,
        })
      );
    }
  }

  if (acceptTerms !== true && acceptTerms !== 'true') {
    return next(
      new AppError('You must accept the terms', 400, {
        acceptTerms: 'Terms must be accepted',
      })
    );
  }

  if (role === 'admin' || (env.ADMIN_EMAIL && normalizedEmail === env.ADMIN_EMAIL)) {
    return next(new AppError('Admin accounts cannot be created through registration', 403));
  }

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return next(
      new AppError('Email is already registered', 409, {
        email: 'Email is already registered',
      })
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const safeRole = role === 'staff' ? 'staff' : 'student';

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: safeRole,
    usn: usn ? usn.trim() : '',
    phone: phone ? phone.trim() : '',
    acceptedTermsAt: new Date(),
  });

  setAuthCookie(res, user);
  return res.status(201).json({ user: sanitizeUser(user) });
});

export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return next(new AppError('Invalid email or password', 401));
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return next(new AppError('Invalid email or password', 401));
  }

  if (user.isBanned) {
    return next(new AppError('Account is suspended', 403));
  }

  setAuthCookie(res, user);
  return res.json({ user: sanitizeUser(user) });
});

export const adminLogin = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return next(new AppError('Invalid email or password', 401));
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return next(new AppError('Invalid email or password', 401));
  }

  if (user.role !== 'admin') {
    return next(new AppError('Security desk / Admin access is required', 403));
  }

  if (user.isBanned) {
    return next(new AppError('Account is suspended', 403));
  }

  setAuthCookie(res, user);
  return res.json({ user: sanitizeUser(user) });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
  });
  return res.json({ ok: true });
});

export const me = asyncHandler(async (req, res) => {
  if (!req.user) {
    if (req.cookies?.token) {
      res.clearCookie('token', {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.IS_PROD,
      });
    }
    return res.json({ user: null });
  }
  return res.json({ user: sanitizeUser(req.user) });
});

export const deleteMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const userItems = await Item.find({ reporter: userId }).select('_id title');
  const userItemIds = userItems.map((i) => i._id);
  const itemTitleMap = new Map(userItems.map((i) => [i._id.toString(), i.title]));

  if (userItemIds.length > 0) {
    const affectedClaims = await Claim.find({
      item: { $in: userItemIds },
      status: { $in: ['pending', 'approved'] },
    });

    if (affectedClaims.length > 0) {
      await Claim.updateMany(
        {
          item: { $in: userItemIds },
          status: { $in: ['pending', 'approved'] },
        },
        {
          $set: {
            status: 'rejected',
            reviewNote: 'The reporter deleted their account',
          },
        }
      );

      await notifyMany(
        affectedClaims.map((c) => ({
          user: c.claimant,
          kind: 'decision',
          text: `Your claim for "${itemTitleMap.get(c.item.toString()) || 'an item'}" was closed because the reporter deleted their account.`,
          link: `/claims/${c._id}`,
        }))
      );
    }

    await Match.deleteMany({
      $or: [{ lostItem: { $in: userItemIds } }, { foundItem: { $in: userItemIds } }],
    });
  }

  // Close the user's open/matched/claim-pending reports (do not delete items or uploads)
  await Item.updateMany(
    { reporter: userId, status: { $in: ['open', 'matched', 'claim-pending'] } },
    { $set: { status: 'closed', approvedClaim: null } }
  );

  // Withdraw any pending or approved claims submitted by this user and update item status
  const activeClaims = await Claim.find({
    claimant: userId,
    status: { $in: ['pending', 'approved'] },
  });
  for (const claim of activeClaims) {
    const wasApproved = claim.status === 'approved';
    const updatedClaim = await Claim.findOneAndUpdate(
      { _id: claim._id, status: { $in: ['pending', 'approved'] } },
      { $set: { status: 'withdrawn' } },
      { returnDocument: 'after' }
    );
    if (!updatedClaim) continue;

    if (wasApproved) {
      await Item.updateOne(
        { _id: claim.item, approvedClaim: claim._id },
        { $set: { approvedClaim: null } }
      );
    }

    const remaining = await Claim.countDocuments({
      item: claim.item,
      status: { $in: ['pending', 'approved'] },
    });
    if (remaining === 0) {
      const hasMatch = await Match.exists({
        foundItem: claim.item,
        status: { $ne: 'dismissed' },
      });
      await Item.updateOne(
        { _id: claim.item, status: 'claim-pending' },
        { $set: { status: hasMatch ? 'matched' : 'open' } }
      );
    }
  }

  await Notification.deleteMany({ user: userId });
  await User.deleteOne({ _id: userId });

  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
  });

  return res.json({ ok: true });
});
