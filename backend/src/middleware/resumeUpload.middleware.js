import multer from 'multer';
import { createHttpError } from '../utils/validation.util.js';

export const MAX_RESUME_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB (aligned with Vercel 4.5 MB limit)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_SIZE_BYTES,
    files: 1,
    fields: 5,
  },
  fileFilter(_req, file, cb) {
    const mime = (file.mimetype || '').toLowerCase().trim();
    const isPdf = mime === 'application/pdf';
    if (!isPdf) {
      cb(
        createHttpError(
          415,
          'UNSUPPORTED_RESUME_FORMAT',
          'Only PDF resume files (application/pdf) are supported.'
        )
      );
      return;
    }
    cb(null, true);
  },
}).single('resume');

export const uploadResumeMiddleware = (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next(
      createHttpError(
        415,
        'UNSUPPORTED_CONTENT_TYPE',
        'Content-Type must be multipart/form-data with a "resume" PDF file field.'
      )
    );
    return;
  }

  upload(req, res, (err) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(
          createHttpError(
            413,
            'FILE_TOO_LARGE',
            'The uploaded resume exceeds the 4 MB maximum size limit.'
          )
        );
        return;
      }

      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          createHttpError(
            400,
            'INVALID_MULTIPART_FIELD',
            'Upload a single PDF file using the field name "resume".'
          )
        );
        return;
      }

      next(
        createHttpError(
          400,
          'MULTIPART_PARSE_ERROR',
          'Could not parse the multipart resume upload request.'
        )
      );
      return;
    }

    next(err);
  });
};

export const sanitizePdfFilename = (originalName) => {
  const base = String(originalName || 'resume.pdf')
    .replace(/[/\\]/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 180);

  if (!base || base === '.') return 'resume.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
};

export const hasPdfMagicBytes = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  return buffer.subarray(0, 4).toString('ascii') === '%PDF';
};
