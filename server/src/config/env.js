import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/campuslost';
const JWT_SECRET = process.env.JWT_SECRET || (NODE_ENV === 'production' ? '' : 'dev-jwt-secret-campuslost');
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const ALLOWED_EMAIL_DOMAIN = (process.env.ALLOWED_EMAIL_DOMAIN || '').trim().toLowerCase();
const MATCH_THRESHOLD = Number(process.env.MATCH_THRESHOLD || 50);
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS || 60);
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const SMTP_HOST = (process.env.SMTP_HOST || '').trim();
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = (process.env.SMTP_USER || '').trim();
const SMTP_PASS = process.env.SMTP_PASS || '';
const MAIL_FROM = (process.env.MAIL_FROM || '').trim();

if (!MONGO_URI) {
  throw new Error('MONGO_URI is required');
}
if (!JWT_SECRET || (NODE_ENV === 'production' && JWT_SECRET === 'change-me')) {
  throw new Error('A secure JWT_SECRET is required');
}
if (Number.isNaN(PORT) || PORT <= 0) {
  throw new Error('PORT must be a positive number');
}
if (Number.isNaN(MATCH_THRESHOLD) || MATCH_THRESHOLD < 0 || MATCH_THRESHOLD > 100) {
  throw new Error('MATCH_THRESHOLD must be between 0 and 100');
}
if (Number.isNaN(RETENTION_DAYS) || RETENTION_DAYS <= 0) {
  throw new Error('RETENTION_DAYS must be a positive number');
}

export const env = {
  NODE_ENV,
  PORT,
  MONGO_URI,
  JWT_SECRET,
  CLIENT_URL,
  ALLOWED_EMAIL_DOMAIN,
  MATCH_THRESHOLD,
  RETENTION_DAYS,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM,
  IS_PROD: NODE_ENV === 'production',
  SERVER_ROOT: serverRoot,
};
