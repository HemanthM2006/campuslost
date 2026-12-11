import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const UPLOADS_DIR = env.UPLOADS_DIR;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 3 * 1024 * 1024,
    files: 3,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP images are allowed', 400, {
          images: 'Unsupported image format',
        })
      );
    }
    return cb(null, true);
  },
});

export const uploadItemImages = upload.array('images', 3);

// ---- Cloudinary (used when CLOUDINARY_URL is set) -------------------------------
// Signed REST calls, so no SDK dependency. Photos keep the same shape in the
// database ({ path, alt }); `path` is then the https URL instead of /uploads/....
const CLOUDINARY_FOLDER = 'campuslost';

export function cloudinarySignature(params, apiSecret) {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(toSign + apiSecret).digest('hex');
}

async function cloudinaryCall(action, params, file) {
  const { cloudName, apiKey, apiSecret } = env.CLOUDINARY;
  const signed = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const form = new FormData();
  for (const [k, v] of Object.entries(signed)) form.append(k, String(v));
  form.append('api_key', apiKey);
  form.append('signature', cloudinarySignature(signed, apiSecret));
  if (file) form.append('file', new Blob([file], { type: 'image/webp' }), 'photo.webp');

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/${action}`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Cloudinary ${action} failed (${res.status}): ${body?.error?.message || 'unknown error'}`);
  }
  return body;
}

/** Public id of a photo stored on this account's Cloudinary, or null for anything else. */
export function cloudinaryPublicId(url) {
  if (!env.CLOUDINARY || typeof url !== 'string') return null;
  const prefix = `https://res.cloudinary.com/${env.CLOUDINARY.cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const m = /^(?:v\d+\/)?(.+)\.[a-z0-9]+$/i.exec(url.slice(prefix.length));
  return m && m[1].startsWith(`${CLOUDINARY_FOLDER}/`) ? m[1] : null;
}

async function storeImage(buffer, id) {
  if (env.CLOUDINARY) {
    try {
      const result = await cloudinaryCall('upload', { public_id: `${CLOUDINARY_FOLDER}/${id}` }, buffer);
      return result.secure_url;
    } catch (err) {
      console.error('[uploads]', err.message);
      throw new AppError('Could not save the photo right now. Please try again.', 503, {
        images: 'Photo storage is unavailable',
      });
    }
  }
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOADS_DIR, `${id}.webp`), buffer);
  return `/uploads/${id}.webp`;
}

export async function processUploadedImages(files = [], alts = []) {
  if (!files || !files.length) return [];

  const saved = [];
  try {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const id = crypto.randomBytes(16).toString('hex');

      // Do not call withMetadata() so EXIF and GPS data are stripped
      let buffer;
      try {
        buffer = await sharp(file.buffer)
          .rotate()
          .resize({ width: 1200, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
      } catch {
        throw new AppError('Invalid or corrupted image file', 400, {
          images: 'Could not process uploaded image',
        });
      }

      const alt = typeof alts[i] === 'string' ? alts[i].trim().slice(0, 120) : '';
      saved.push({ path: await storeImage(buffer, id), alt });
    }
  } catch (err) {
    // Don't leave earlier photos of this request behind when a later one fails.
    await unlinkUploadedImages(saved);
    throw err;
  }

  return saved;
}

export async function unlinkUploadedImages(images = []) {
  for (const img of images) {
    const rawPath = String((typeof img === 'string' ? img : img?.path) || '');
    if (!rawPath) continue;

    if (/^https?:\/\//i.test(rawPath)) {
      const publicId = cloudinaryPublicId(rawPath);
      if (!publicId) continue;
      await cloudinaryCall('destroy', { public_id: publicId }).catch((err) => {
        console.error('Failed to remove orphaned upload:', err.message);
      });
      continue;
    }

    const base = path.basename(rawPath);
    if (!base) continue;
    await fs.unlink(path.join(UPLOADS_DIR, base)).catch((err) => {
      if (err?.code !== 'ENOENT') {
        console.error('Failed to remove orphaned upload:', err.message);
      }
    });
  }
}
