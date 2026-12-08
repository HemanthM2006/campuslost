import { apiRequest } from './client.js';

export function getNotifications() {
  return apiRequest('/notifications');
}

export function markAllNotificationsRead() {
  return apiRequest('/notifications/read-all', { method: 'POST' });
}
