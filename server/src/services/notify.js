import { Notification } from '../models/Notification.js';

export async function createNotification({ user, kind, text, link = '' }) {
  if (!user) return null;
  return Notification.create({ user, kind, text, link });
}

export async function notifyMany(items) {
  if (!items || !items.length) return [];
  return Notification.insertMany(items);
}
