import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

/**
 * Ensures there is a single admin user matching ADMIN_EMAIL / ADMIN_PASSWORD from server/.env.
 */
export async function ensureAdminUser() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    console.warn('[admin] ADMIN_EMAIL or ADMIN_PASSWORD is not configured in server/.env');
    return null;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);

  let admin = await User.findOne({ email: env.ADMIN_EMAIL });
  if (!admin) {
    admin = await User.findOne({ role: 'admin' });
  }

  if (admin) {
    admin.email = env.ADMIN_EMAIL;
    admin.passwordHash = passwordHash;
    admin.role = 'admin';
    admin.isBanned = false;
    if (!admin.name) {
      admin.name = 'Campus Security Admin';
    }
    if (!admin.acceptedTermsAt) {
      admin.acceptedTermsAt = new Date();
    }
    await admin.save();
  } else {
    admin = await User.create({
      name: 'Campus Security Admin',
      email: env.ADMIN_EMAIL,
      passwordHash,
      role: 'admin',
      phone: '9800000001',
      acceptedTermsAt: new Date(),
    });
  }

  // Enforce a single admin account by demoting any leftover admin records
  await User.updateMany(
    { role: 'admin', _id: { $ne: admin._id } },
    { $set: { role: 'staff' } }
  );

  return admin;
}
