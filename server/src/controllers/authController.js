import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Claim } from '../models/Claim.js';
import { Item } from '../models/Item.js';
import { Match } from '../models/Match.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { sendPasswordResetEmail } from '../services/mail.js';
import { notifyMany } from '../services/notify.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { clearAuthCookie, setAuthCookieToken } from '../utils/authCookie.js';
import { publicTitle, sanitizeUser } from '../utils/serialize.js';

function setAuthCookie(res, user) {
  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role, tv: user.tokenVersion ?? 0 },
    env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  setAuthCookieToken(res, token);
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
  clearAuthCookie(res);
  return res.json({ ok: true });
});

export const forgotPassword = asyncHandler(async (req, res, next) => {
  const passwordResetEnabled = !env.IS_PROD || env.SMTP_CONFIGURED;
  if (!passwordResetEnabled) {
    return next(
      new AppError('Password reset is not available. Contact the Security desk.', 503)
    );
  }

  const isDirectDevReset = env.NODE_ENV === 'development' && !env.IS_PROD && !env.SMTP_CONFIGURED;
  const normalizedEmail = String(req.body.email || '').trim().toLowerCase();
  const genericMessage = 'If an account matches that email, a password reset link has been sent.';

  if (!normalizedEmail) {
    if (isDirectDevReset) {
      return next(new AppError('Email is required', 400, { email: 'Email is required' }));
    }
    return res.json({ ok: true, message: genericMessage });
  }

  const user = await User.findOne({ email: normalizedEmail });
  const isAdminAccount = Boolean(
    user &&
      (user.role === 'admin' || (env.ADMIN_EMAIL && user.email.toLowerCase() === env.ADMIN_EMAIL))
  );

  if (isDirectDevReset) {
    if (!user || user.isBanned) {
      return next(
        new AppError('No active account found with that email', 404, {
          email: 'No active account found with that email',
        })
      );
    }
    if (isAdminAccount) {
      return next(
        new AppError('The Security desk admin password cannot be reset here', 403, {
          email: 'Admin password cannot be reset here',
        })
      );
    }
  } else if (!user || isAdminAccount || user.isBanned) {
    return res.json({ ok: true, message: genericMessage });
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetTokenHash = tokenHash;
  user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const resetPath = `/reset-password?token=${rawToken}`;
  if (isDirectDevReset) {
    return res.json({ ok: true, devResetPath: resetPath });
  }

  const resetUrl = `${env.APP_URL}${resetPath}`;
  sendPasswordResetEmail(user.email, resetUrl).catch((err) => {
    console.error('Failed to send password reset email:', err?.message || err);
  });

  return res.json({ ok: true, message: genericMessage });
});

export const resetPassword = asyncHandler(async (req, res, next) => {
  const passwordResetEnabled = !env.IS_PROD || env.SMTP_CONFIGURED;
  if (!passwordResetEnabled) {
    return next(
      new AppError('Password reset is not available. Contact the Security desk.', 503)
    );
  }

  const token = String(req.body.token || '').trim();
  const password = String(req.body.password || '');

  if (!token) {
    return next(new AppError('Reset token is required', 400));
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpires: { $gt: new Date() },
  }).select('+resetTokenHash');

  if (
    !user ||
    user.role === 'admin' ||
    (env.ADMIN_EMAIL && user.email.toLowerCase() === env.ADMIN_EMAIL)
  ) {
    return next(new AppError('Reset link is invalid or has expired', 400));
  }

  user.passwordHash = await bcrypt.hash(password, 10);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  return res.json({
    ok: true,
    message: 'Password updated. You can now log in with your new password.',
  });
});

export const me = asyncHandler(async (req, res) => {
  if (!req.user) {
    if (req.cookies?.token) {
      clearAuthCookie(res);
    }
    return res.json({ user: null });
  }
  return res.json({ user: sanitizeUser(req.user) });
});

export const updateMe = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return next(new AppError('User not found', 404));
  }

  if (req.body.name !== undefined) {
    user.name = String(req.body.name).trim();
  }
  if (req.body.phone !== undefined) {
    user.phone = String(req.body.phone).trim();
  }
  if (req.body.usn !== undefined) {
    user.usn = String(req.body.usn).trim();
  }
  if (req.body.emailNotifications !== undefined) {
    user.emailNotifications = Boolean(req.body.emailNotifications);
  }

  await user.save();
  return res.json({ user: sanitizeUser(user) });
});

export const changePassword = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    return next(new AppError('User not found', 404));
  }

  if (
    user.role === 'admin' ||
    (env.ADMIN_EMAIL && user.email.toLowerCase() === env.ADMIN_EMAIL)
  ) {
    return next(
      new AppError(
        'The Security desk admin password cannot be changed here. Update ADMIN_PASSWORD on the server.',
        403
      )
    );
  }

  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');

  const currentMatches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!currentMatches) {
    return next(
      new AppError('Current password is incorrect', 400, {
        currentPassword: 'Current password is incorrect',
      })
    );
  }

  const sameAsOld = await bcrypt.compare(newPassword, user.passwordHash);
  if (sameAsOld) {
    return next(
      new AppError('New password must be different from your current password', 400, {
        newPassword: 'New password must be different from your current password',
      })
    );
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  setAuthCookie(res, user);
  return res.json({
    ok: true,
    message: 'Password updated. Any other signed-in devices have been logged out.',
  });
});

export const deleteMe = asyncHandler(async (req, res, next) => {
  const userId = req.user._id;
  const currentPassword = String(req.body?.password || '');

  if (!currentPassword) {
    return next(
      new AppError('Current password is required', 400, {
        password: 'Current password is required',
      })
    );
  }

  const currentUser = await User.findById(userId);
  if (!currentUser || !(await bcrypt.compare(currentPassword, currentUser.passwordHash))) {
    return next(
      new AppError('Current password is incorrect', 400, {
        password: 'Current password is incorrect',
      })
    );
  }

  const userItems = await Item.find({ reporter: userId }).select(
    '_id title type isSensitive category zone'
  );
  const userItemIds = userItems.map((i) => i._id);
  const itemTitleMap = new Map(userItems.map((i) => [i._id.toString(), publicTitle(i)]));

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
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
  await User.deleteOne({ _id: userId });

  clearAuthCookie(res);

  return res.json({ ok: true });
});
