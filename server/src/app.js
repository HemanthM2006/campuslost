import path from 'path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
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

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: env.IS_PROD ? 'same-origin' : 'cross-origin',
    },
  })
);
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '100kb' }));

if (!env.IS_PROD) {
  app.use(morgan('dev'));
}

app.use('/uploads', express.static(path.join(env.SERVER_ROOT, 'uploads')));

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
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads).*/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
