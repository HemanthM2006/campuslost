import { apiRequest } from './client.js';

export function getAdminOverview() {
  return apiRequest('/admin/overview');
}

export function getAdminItems(params = {}) {
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      search.set(key, String(val));
    }
  }
  const qs = search.toString();
  return apiRequest(`/admin/items${qs ? `?${qs}` : ''}`);
}

export function getAdminItem(id) {
  return apiRequest(`/admin/items/${id}`);
}

export function createWalkInItem(formData) {
  return apiRequest('/admin/items/walk-in', { method: 'POST', body: formData });
}

export function bulkUpdateAdminItems(ids, action) {
  return apiRequest('/admin/items/bulk', { method: 'POST', body: { ids, action } });
}

export function updateAdminItemStatus(id, status) {
  return apiRequest(`/admin/items/${id}/status`, { method: 'PATCH', body: { status } });
}

export function toggleAdminItemHidden(id, isHidden) {
  return apiRequest(`/admin/items/${id}/hide`, { method: 'PATCH', body: { isHidden } });
}

export function completeDeskHandover(id, payload) {
  return apiRequest(`/admin/items/${id}/handover`, { method: 'POST', body: payload });
}

export function getAdminClaims() {
  return apiRequest('/admin/claims');
}

export function getAdminClaim(id) {
  return apiRequest(`/admin/claims/${id}`);
}

export function getAdminFlags() {
  return apiRequest('/admin/flags');
}

export function updateAdminFlag(id, resolved) {
  return apiRequest(`/admin/flags/${id}`, { method: 'PATCH', body: { resolved } });
}

export function getAdminUsers() {
  return apiRequest('/admin/users');
}

export function updateAdminUser(id, payload) {
  return apiRequest(`/admin/users/${id}`, { method: 'PATCH', body: payload });
}

export function getAdminAudit(params = {}) {
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      search.set(key, String(val));
    }
  }
  const qs = search.toString();
  return apiRequest(`/admin/audit${qs ? `?${qs}` : ''}`);
}

export function getPurgePreview() {
  return apiRequest('/admin/purge-preview');
}

export function purgeAdminClosedData(confirmText = 'PURGE') {
  return apiRequest('/admin/purge-closed', { method: 'POST', body: { confirmText } });
}
