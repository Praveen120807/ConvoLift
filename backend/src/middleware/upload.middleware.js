import multer from 'multer';
import {
  ALLOWED_AUDIO_MIME_TYPES,
  MAX_AUDIO_SIZE_BYTES,
  isSupportedAudioMimeType,
  normalizeMimeType,
} from '../utils/audio.util.js';

const createAppError = (statusCode, errorCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.errorCode = errorCode;
  return err;
};

const supportedList = Array.from(ALLOWED_AUDIO_MIME_TYPES).join(', ');

const upload = multer({
  // memoryStorage keeps audio strictly in RAM for this request — no disk files left behind
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_SIZE_BYTES,
    files: 1,
    fields: 5,
  },
  fileFilter(_req, file, cb) {
    const normalized = normalizeMimeType(file.mimetype);
    if (!isSupportedAudioMimeType(normalized)) {
      cb(
        createAppError(
          415,
          'UNSUPPORTED_AUDIO_FORMAT',
          `Unsupported audio format (${normalized || 'unknown'}). Allowed types: ${supportedList}.`
        )
      );
      return;
    }
    cb(null, true);
  },
}).single('audio');

export const uploadAudioMiddleware = (req, res, next) => {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next(
      createAppError(
        415,
        'UNSUPPORTED_CONTENT_TYPE',
        'Content-Type must be multipart/form-data with an "audio" file field.'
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
          createAppError(
            413,
            'FILE_TOO_LARGE',
            'The uploaded audio file exceeds the 4 MB maximum size limit.'
          )
        );
        return;
      }

      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(
          createAppError(
            400,
            'INVALID_MULTIPART_FIELD',
            'Invalid file field. Upload a single audio file using the field name "audio".'
          )
        );
        return;
      }

      next(
        createAppError(
          400,
          'MULTIPART_PARSE_ERROR',
          'Could not parse the multipart audio upload request.'
        )
      );
      return;
    }

    next(err);
  });
};
