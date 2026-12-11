import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { sendMail } from './mail.js';

const SUBJECT_BY_KIND = {
  match: 'Possible match for your report',
  claim: 'New claim on your report',
  decision: 'Update on your claim',
  message: 'New message on a claim',
  system: 'CampusLost update',
};

const MESSAGE_COOLDOWN_MS = 15 * 60 * 1000;
const lastMessageEmailAt = new Map();

let customEmailSender = null;

export function setEmailNotificationSender(fn) {
  customEmailSender = typeof fn === 'function' ? fn : null;
}

export function clearEmailCooldowns() {
  lastMessageEmailAt.clear();
}

function resolveSubject(kind) {
  return SUBJECT_BY_KIND[kind] || SUBJECT_BY_KIND.system;
}

function buildFullUrl(link) {
  if (!link) return env.APP_URL;
  if (/^https?:\/\//i.test(link)) return link;
  return `${env.APP_URL}${link.startsWith('/') ? link : `/${link}`}`;
}

function buildEmailBody(text, link) {
  const fullUrl = buildFullUrl(link);
  const settingsUrl = `${env.APP_URL}/settings`;
  return `${text}\n\nView details: ${fullUrl}\n\nYou can turn email notifications off in Settings (${settingsUrl}).`;
}

function pruneCooldownMap(now) {
  if (lastMessageEmailAt.size < 500) return;
  for (const [key, ts] of lastMessageEmailAt.entries()) {
    if (now - ts >= MESSAGE_COOLDOWN_MS) {
      lastMessageEmailAt.delete(key);
    }
  }
}

export async function dispatchNotificationEmails(entries, options = {}) {
  const list = (entries || []).filter((e) => e && e.user);
  if (list.length === 0) return;

  const smtpReady =
    options.smtpConfigured !== undefined ? Boolean(options.smtpConfigured) : env.SMTP_CONFIGURED;
  const sendFn = options.sendEmail || customEmailSender || sendMail;

  try {
    const userIds = [...new Set(list.map((e) => e.user.toString()))];
    const users = await User.find({ _id: { $in: userIds } })
      .select('_id email emailNotifications isBanned')
      .lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const now = Date.now();
    pruneCooldownMap(now);

    for (const entry of list) {
      const recipient = userMap.get(entry.user.toString());
      if (!recipient || !recipient.email || recipient.isBanned) continue;
      if (recipient.emailNotifications === false) continue;

      if (entry.kind === 'message') {
        const cooldownKey = `${recipient._id.toString()}:${entry.link || ''}`;
        const prev = lastMessageEmailAt.get(cooldownKey);
        if (prev && now - prev < MESSAGE_COOLDOWN_MS) {
          continue;
        }
        lastMessageEmailAt.set(cooldownKey, now);
      }

      const subject = entry.subject || resolveSubject(entry.kind);
      const body = buildEmailBody(entry.text, entry.link);

      if (smtpReady || options.sendEmail || customEmailSender) {
        try {
          await sendFn({ to: recipient.email, subject, text: body });
        } catch (err) {
          console.error('[notify email]', err.message);
        }
      } else if (!env.IS_PROD) {
        console.log(`[email] to ${recipient.email}: ${subject}`);
      }
    }
  } catch (err) {
    console.error('[notify email lookup]', err.message);
  }
}

export async function createNotification({ user, kind, text, link = '', subject = '' }) {
  if (!user) return null;
  const doc = await Notification.create({ user, kind, text, link });
  void dispatchNotificationEmails([{ user, kind, text, link, subject }]);
  return doc;
}

export async function notifyMany(items) {
  if (!items || !items.length) return [];
  // `subject` only customises the email; it is not stored on the notification.
  const docs = await Notification.insertMany(
    items.map(({ user, kind, text, link = '' }) => ({ user, kind, text, link }))
  );
  void dispatchNotificationEmails(items);
  return docs;
}
