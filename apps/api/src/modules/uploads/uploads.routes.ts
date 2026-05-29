import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { env } from '../../config/env';
import { asyncHandler, ok } from '../../lib/http';
import { requireAuth } from '../../middleware/auth';
import { BadRequest } from '../../lib/errors';

const router = Router();
router.use(requireAuth);

// Ensure upload dir exists
fs.mkdirSync(env.UPLOAD_DIR, { recursive: true });

const ALLOWED: Record<string, 'IMAGE' | 'FILE' | 'VOICE'> = {
  'image/jpeg': 'IMAGE',
  'image/png': 'IMAGE',
  'image/webp': 'IMAGE',
  'image/gif': 'IMAGE',
  'image/heic': 'IMAGE',
  'audio/webm': 'VOICE',
  'audio/ogg': 'VOICE',
  'audio/mpeg': 'VOICE',
  'audio/mp4': 'VOICE',
  'audio/wav': 'VOICE',
  'application/pdf': 'FILE',
  'application/msword': 'FILE',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'FILE',
  'application/vnd.ms-excel': 'FILE',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'FILE',
  'text/plain': 'FILE',
  'application/zip': 'FILE',
  'application/json': 'FILE',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 12) || '';
    const safe = crypto.randomBytes(16).toString('hex');
    cb(null, `${Date.now()}_${safe}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
    cb(null, true);
  },
});

router.post(
  '/',
  (req, res, next) =>
    upload.single('file')(req, res, (err) => {
      if (err) return next(BadRequest(err.message));
      next();
    }),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw BadRequest('No file uploaded');

    const kind = ALLOWED[file.mimetype];
    const url = `${env.PUBLIC_API_URL}/uploads/${file.filename}`;

    return ok(
      res,
      {
        kind,
        url,
        fileName: file.originalname,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
      201,
    );
  }),
);

export default router;
