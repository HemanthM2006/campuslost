import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { ensureAdminUser } from './services/adminBootstrap.js';
import { startExpiryJob } from './services/expiry.js';

async function start() {
  await mongoose.connect(env.MONGO_URI);
  console.log(`Connected to MongoDB at ${env.MONGO_URI}`);

  const admin = await ensureAdminUser();
  if (admin) {
    console.log(`Admin account synced for ${admin.email}`);
  }

  app.listen(env.PORT, () => {
    console.log(`CampusLost server listening on http://localhost:${env.PORT}`);
  });

  startExpiryJob();
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
