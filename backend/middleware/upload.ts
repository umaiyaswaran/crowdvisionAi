import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'backend', 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.avi', '.mov']);

function makeSafeFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const safeExt =
    ALLOWED_IMAGE_EXTS.has(ext) || ALLOWED_VIDEO_EXTS.has(ext) ? ext : '.bin';
  return `${crypto.randomUUID()}${safeExt}`;
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, makeSafeFilename(file.originalname));
  },
});

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ALLOWED_IMAGE_EXTS.has(ext) ||
      file.mimetype.startsWith('image/')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported image format. Allowed: JPG, PNG, WEBP.'));
    }
  },
});

export const uploadVideoMiddleware = multer({
  storage: diskStorage,
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ALLOWED_VIDEO_EXTS.has(ext) ||
      file.mimetype.startsWith('video/')
    ) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported video format. Allowed: MP4, AVI, MOV.'));
    }
  },
});

export function resolveSafeUploadPath(filename: string): string {
  const base = path.basename(filename);
  const resolved = path.resolve(UPLOADS_DIR, base);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path');
  }
  return resolved;
}
