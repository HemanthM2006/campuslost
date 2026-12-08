import { apiRequest } from './client.js';

export function getMeta() {
  return apiRequest('/meta');
}

export function getPublicStats() {
  return apiRequest('/stats/public');
}
