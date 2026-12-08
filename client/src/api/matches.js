import { apiRequest } from './client.js';

export function getItemMatches(itemId) {
  return apiRequest(`/items/${itemId}/matches`);
}

export function getMyMatches() {
  return apiRequest('/matches/mine');
}

export function dismissMatch(matchId) {
  return apiRequest(`/matches/${matchId}/dismiss`, { method: 'POST' });
}

export function getDemoMatch() {
  return apiRequest('/demo/match');
}
