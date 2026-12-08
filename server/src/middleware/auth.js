import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from './errorHandler.js';

async function loadUserFromCookie(req) {
  const token = req.cookies?.token;
  if (!token) return null;

  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (!decoded?.sub) return null;

  const user = await User.findById(decoded.sub).select('-passwordHash');
  if (!user) return null;

  const tokenVersion = typeof decoded.tv === 'number' ? decoded.tv : 0;
  if (tokenVersion !== (user.tokenVersion ?? 0)) {
    return null;
  }

  return user;
}

export async function requireAuth(req, res, next) {
  try {
    const user = await loadUserFromCookie(req);
    if (!user) {
      return next(new AppError('Authentication required', 401));
    }
    if (user.isBanned) {
      return next(new AppError('Account is suspended', 403));
    }
    req.user = user;
    return next();
  } catch {
    return next(new AppError('Invalid or expired session', 401));
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const user = await loadUserFromCookie(req);
    if (user && !user.isBanned) {
      req.user = user;
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  return next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError('Admin access required', 403));
  }
  return next();
}
