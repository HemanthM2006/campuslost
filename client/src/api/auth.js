import { apiRequest } from './client.js';

export function register(payload) {
  return apiRequest('/auth/register', { method: 'POST', body: payload });
}

export function login(payload) {
  return apiRequest('/auth/login', { method: 'POST', body: payload });
}

export function adminLogin(payload) {
  return apiRequest('/auth/admin/login', { method: 'POST', body: payload });
}

export function logout() {
  return apiRequest('/auth/logout', { method: 'POST' });
}

export function getMe() {
  return apiRequest('/auth/me');
}

export function updateMe(payload) {
  return apiRequest('/auth/me', { method: 'PATCH', body: payload });
}

export function changePassword(payload) {
  return apiRequest('/auth/change-password', { method: 'POST', body: payload });
}

export function deleteMe(password) {
  return apiRequest('/auth/me', { method: 'DELETE', body: { password } });
}

export function forgotPassword(email) {
  return apiRequest('/auth/forgot-password', { method: 'POST', body: { email } });
}

export function resetPassword(payload) {
  return apiRequest('/auth/reset-password', { method: 'POST', body: payload });
}
