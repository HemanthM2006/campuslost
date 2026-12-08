import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const UPLOADS_DIR = path.join(env.SERVER_ROOT, 'uploads');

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

export async function processUploadedImages(files = [], alts = []) {
  if (!files || !files.length) return [];
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const saved = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const filename = `${crypto.randomBytes(16).toString('hex')}.webp`;
    const dest = path.join(UPLOADS_DIR, filename);

    // Do not call withMetadata() so EXIF and GPS data are stripped
    try {
      await sharp(file.buffer)
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toFile(dest);
    } catch {
      throw new AppError('Invalid or corrupted image file', 400, {
        images: 'Could not process uploaded image',
      });
    }

    const alt = typeof alts[i] === 'string' ? alts[i].trim().slice(0, 120) : '';
    saved.push({
      path: `/uploads/${filename}`,
      alt,
    });
  }

  return saved;
}

export async function unlinkUploadedImages(images = []) {
  for (const img of images) {
    const rawPath = typeof img === 'string' ? img : img?.path;
    const base = path.basename(String(rawPath || ''));
    if (!base) continue;
    await fs.unlink(path.join(UPLOADS_DIR, base)).catch((err) => {
      if (err?.code !== 'ENOENT') {
        console.error('Failed to remove orphaned upload:', err.message);
      }
    });
  }
}
