import { constants } from 'fs';
import fs from 'fs/promises';
import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { ensureAdminUser } from './services/adminBootstrap.js';
import { startExpiryJob } from './services/expiry.js';
import { warmUpEngine } from './ml/engine.js';

function getMongoHost(uri) {
  try {
    const normalized = uri
      .replace(/^mongodb\+srv:\/\//i, 'https://')
      .replace(/^mongodb:\/\//i, 'http://');
    return new URL(normalized).host || mongoose.connection.host || 'mongodb';
  } catch {
    return mongoose.connection.host || 'mongodb';
  }
}

let server = null;
let expiryTimer = null;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  if (expiryTimer) {
    clearInterval(expiryTimer);
    expiryTimer = null;
  }

  const closeMongoAndExit = async () => {
    try {
      await mongoose.connection.close();
      process.exit(0);
    } catch (err) {
      console.error('Error closing MongoDB connection:', err);
      process.exit(1);
    }
  };

  if (server) {
    const forceTimer = setTimeout(() => {
      console.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000);
    if (typeof forceTimer.unref === 'function') forceTimer.unref();

    server.close(async () => {
      clearTimeout(forceTimer);
      await closeMongoAndExit();
    });
  } else {
    await closeMongoAndExit();
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

async function start() {
  await mongoose.connect(env.MONGO_URI);
  console.log(`Connected to MongoDB (${getMongoHost(env.MONGO_URI)})`);

  if (env.IS_PROD) {
    if (!env.SMTP_CONFIGURED) {
      console.warn(
        '[mail] SMTP is not fully configured; password reset is disabled in production.'
      );
    }
    try {
      await fs.mkdir(env.UPLOADS_DIR, { recursive: true });
      await fs.access(env.UPLOADS_DIR, constants.F_OK | constants.W_OK);
    } catch (err) {
      console.error(
        `[uploads] Directory ${env.UPLOADS_DIR} does not exist or is not writable: ${err.message}`
      );
    }
  }

  const admin = await ensureAdminUser();
  if (admin) {
    console.log(`Admin account synced for ${admin.email}`);
  }

  server = app.listen(env.PORT, () => {
    console.log(`CampusLost server listening on port ${env.PORT}`);
  });

  expiryTimer = startExpiryJob();

  // Load the match model in the background so the first report is not slow.
  const mlStart = Date.now();
  warmUpEngine()
    .then((engine) => {
      if (engine) console.log(`[ml] ready in ${Date.now() - mlStart} ms`);
    })
    .catch((err) => console.error('[ml] warm-up failed:', err.message));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
