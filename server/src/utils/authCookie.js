import { env } from '../config/env.js';

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.IS_PROD,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function setAuthCookieToken(res, token) {
  res.cookie('token', token, getAuthCookieOptions());
}

export function clearAuthCookie(res) {
  const opts = getAuthCookieOptions();
  delete opts.maxAge;
  res.clearCookie('token', opts);
}
