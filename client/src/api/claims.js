import { apiRequest } from './client.js';

export function createClaim(payload) {
  return apiRequest('/claims', { method: 'POST', body: payload });
}

export function getMyClaims() {
  return apiRequest('/claims/mine');
}

export function getIncomingClaims() {
  return apiRequest('/claims/incoming');
}

export function getClaim(id) {
  return apiRequest(`/claims/${id}`);
}

export function addClaimMessage(id, body) {
  return apiRequest(`/claims/${id}/messages`, { method: 'POST', body: { body } });
}

export function decideClaim(id, payload) {
  return apiRequest(`/claims/${id}/decision`, { method: 'POST', body: payload });
}

export function completeClaim(id, code) {
  return apiRequest(`/claims/${id}/complete`, {
    method: 'POST',
    body: code !== undefined ? { code } : {},
  });
}

export function withdrawClaim(id) {
  return apiRequest(`/claims/${id}/withdraw`, { method: 'POST' });
}
