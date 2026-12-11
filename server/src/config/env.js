import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PROD = NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || (IS_PROD ? '' : 'mongodb://127.0.0.1:27017/campuslost');
const ALLOW_LOCAL_DB = process.env.ALLOW_LOCAL_DB === 'true';
const JWT_SECRET = process.env.JWT_SECRET || (IS_PROD ? '' : 'dev-jwt-secret-campuslost');
// On Render, RENDER_EXTERNAL_URL (e.g. https://campuslost.onrender.com) is provided
// automatically, so APP_URL only needs setting for a custom domain or another host.
const APP_URL = (
  process.env.APP_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  (IS_PROD ? '' : 'http://localhost:5173')
)
  .trim()
  .replace(/\/+$/, '');
const CLIENT_URL = (process.env.CLIENT_URL || (IS_PROD ? APP_URL : 'http://localhost:5173'))
  .trim()
  .replace(/\/+$/, '');
const TRUST_PROXY = Number(process.env.TRUST_PROXY ?? 1);
const ALLOWED_EMAIL_DOMAIN = (process.env.ALLOWED_EMAIL_DOMAIN || '').trim().toLowerCase();
const MATCH_THRESHOLD = Number(process.env.MATCH_THRESHOLD || 50);
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS || 60);
const MATCH_ENGINE = (process.env.MATCH_ENGINE || 'ml').trim().toLowerCase();
const ML_MODEL_DIR = process.env.ML_MODEL_DIR
  ? path.resolve(serverRoot, process.env.ML_MODEL_DIR)
  : path.join(serverRoot, 'ml-model');
const ML_THREADS = Number(process.env.ML_THREADS || 1);
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const SMTP_HOST = (process.env.SMTP_HOST || '').trim();
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = (process.env.SMTP_USER || '').trim();
const SMTP_PASS = process.env.SMTP_PASS || '';
const MAIL_FROM = (process.env.MAIL_FROM || '').trim();
const SMTP_CONFIGURED = Boolean(
  SMTP_HOST && !Number.isNaN(SMTP_PORT) && SMTP_PORT > 0 && SMTP_USER && SMTP_PASS && MAIL_FROM
);
const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? path.resolve(serverRoot, process.env.UPLOADS_DIR)
  : path.join(serverRoot, 'uploads');

// Optional: store photos on Cloudinary instead of the local disk (for hosts whose
// disk is wiped on restart). Format: cloudinary://API_KEY:API_SECRET@CLOUD_NAME
function parseCloudinaryUrl(raw) {
  const value = (raw || '').trim();
  if (!value) return null;
  const m = /^cloudinary:\/\/([^:@\s]+):([^@\s]+)@([A-Za-z0-9_-]+)$/.exec(value);
  if (!m) {
    throw new Error('CLOUDINARY_URL must look like cloudinary://API_KEY:API_SECRET@CLOUD_NAME');
  }
  return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] };
}
const CLOUDINARY = parseCloudinaryUrl(process.env.CLOUDINARY_URL);

function isLocalMongoUri(uri) {
  try {
    const normalized = uri.replace(/^mongodb\+srv:\/\//i, 'https://').replace(/^mongodb:\/\//i, 'http://');
    const hostname = new URL(normalized).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return /(?:localhost|127\.0\.0\.1)/i.test(uri);
  }
}

const EXAMPLE_JWT_SECRETS = new Set(['change-me', 'dev-jwt-secret-campuslost']);

if (!MONGO_URI) {
  throw new Error('MONGO_URI is required');
}
if (!JWT_SECRET || (IS_PROD && EXAMPLE_JWT_SECRETS.has(JWT_SECRET))) {
  throw new Error('A secure JWT_SECRET is required');
}
if (IS_PROD && JWT_SECRET.length < 32) {
  throw new Error('In production, JWT_SECRET must be at least 32 characters long');
}
if (IS_PROD && (!ADMIN_PASSWORD || ADMIN_PASSWORD === 'change-me-admin-password')) {
  throw new Error('In production, ADMIN_PASSWORD must be set and cannot use the example value');
}
if (IS_PROD && !ALLOW_LOCAL_DB && isLocalMongoUri(MONGO_URI)) {
  throw new Error(
    'In production, MONGO_URI cannot point to localhost/127.0.0.1 unless ALLOW_LOCAL_DB=true'
  );
}
if (IS_PROD && (!APP_URL || !/^https?:\/\//i.test(APP_URL))) {
  throw new Error('In production, APP_URL is required (e.g. https://campuslost.example.com)');
}
if (Number.isNaN(PORT) || PORT <= 0) {
  throw new Error('PORT must be a positive number');
}
if (Number.isNaN(TRUST_PROXY) || TRUST_PROXY < 0) {
  throw new Error('TRUST_PROXY must be a non-negative number');
}
if (Number.isNaN(MATCH_THRESHOLD) || MATCH_THRESHOLD < 0 || MATCH_THRESHOLD > 100) {
  throw new Error('MATCH_THRESHOLD must be between 0 and 100');
}
if (!['ml', 'rules'].includes(MATCH_ENGINE)) {
  throw new Error('MATCH_ENGINE must be "ml" or "rules"');
}
if (!Number.isInteger(ML_THREADS) || ML_THREADS < 1) {
  throw new Error('ML_THREADS must be a positive whole number');
}
if (Number.isNaN(RETENTION_DAYS) || RETENTION_DAYS <= 0) {
  throw new Error('RETENTION_DAYS must be a positive number');
}

export const env = {
  NODE_ENV,
  PORT,
  MONGO_URI,
  ALLOW_LOCAL_DB,
  JWT_SECRET,
  APP_URL,
  CLIENT_URL,
  TRUST_PROXY,
  ALLOWED_EMAIL_DOMAIN,
  MATCH_THRESHOLD,
  RETENTION_DAYS,
  MATCH_ENGINE,
  ML_MODEL_DIR,
  ML_THREADS,
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM,
  SMTP_CONFIGURED,
  UPLOADS_DIR,
  CLOUDINARY,
  IS_PROD,
  SERVER_ROOT: serverRoot,
};
