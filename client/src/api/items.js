import { apiRequest } from './client.js';

export function listItems(params = {}) {
  const search = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      search.set(key, String(val));
    }
  }
  const qs = search.toString();
  return apiRequest(`/items${qs ? `?${qs}` : ''}`);
}

export function getMyItems() {
  return apiRequest('/items/mine');
}

export function getItem(id) {
  return apiRequest(`/items/${id}`);
}

export function createItem(formData) {
  return apiRequest('/items', { method: 'POST', body: formData });
}

export function updateItem(id, payload) {
  return apiRequest(`/items/${id}`, { method: 'PATCH', body: payload });
}

export function closeItem(id) {
  return apiRequest(`/items/${id}/close`, { method: 'POST' });
}

export function flagItem(id, payload) {
  return apiRequest(`/items/${id}/flag`, { method: 'POST', body: payload });
}
