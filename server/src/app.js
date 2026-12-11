import path from 'path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import flagRoutes from './routes/flagRoutes.js';
import itemRoutes from './routes/itemRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import metaRoutes from './routes/metaRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

const app = express();

app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

const defaultCsp = helmet.contentSecurityPolicy.getDefaultDirectives();
app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: env.IS_PROD ? 'same-origin' : 'cross-origin',
    },
    contentSecurityPolicy: {
      directives: {
        ...defaultCsp,
        'img-src': [
          "'self'",
          'data:',
          'blob:',
          ...(env.CLOUDINARY ? [`https://res.cloudinary.com/${env.CLOUDINARY.cloudName}/`] : []),
        ],
        'upgrade-insecure-requests': env.IS_PROD && env.APP_URL.startsWith('https://') ? [] : null,
      },
    },
  })
);

if (!env.IS_PROD) {
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
} else if (env.CLIENT_URL && env.CLIENT_URL !== env.APP_URL) {
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
}

app.use(compression());
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));

if (!env.IS_PROD) {
  app.use(morgan('dev'));
}

app.use(
  '/uploads',
  express.static(env.UPLOADS_DIR, {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'public, max-age=604800');
    },
  })
);

app.get('/api/health', (req, res) => {
  const db = mongoose.connection.readyState === 1;
  return res.status(db ? 200 : 503).json({ ok: db, db });
});

app.use('/api/auth', authRoutes);
app.use('/api', metaRoutes);
app.use('/api/items', itemRoutes);
app.use('/api', matchRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api', flagRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);

if (env.IS_PROD) {
  const clientDist = path.resolve(env.SERVER_ROOT, '../client/dist');
  app.use(
    '/assets',
    express.static(path.join(clientDist, 'assets'), {
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    })
  );
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get(/^(?!\/api|\/uploads).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
