import path from 'node:path';

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/aac',
]);

export const MIME_TO_EXTENSION = {
  'audio/webm': 'webm',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
};

export const MAX_AUDIO_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB

export const normalizeMimeType = (rawMimeType) => {
  if (!rawMimeType || typeof rawMimeType !== 'string') {
    return '';
  }
  return rawMimeType.split(';')[0].trim().toLowerCase();
};

export const isSupportedAudioMimeType = (rawMimeType) => {
  return ALLOWED_AUDIO_MIME_TYPES.has(normalizeMimeType(rawMimeType));
};

export const sanitizeFilename = (originalName, mimeType) => {
  const defaultExt = MIME_TO_EXTENSION[normalizeMimeType(mimeType)] || 'webm';

  if (!originalName || typeof originalName !== 'string' || originalName.trim() === '') {
    return `recording.${defaultExt}`;
  }

  // Strip any directory paths to prevent path traversal and avoid exposing paths
  const basename = path.posix.basename(originalName.replace(/\\/g, '/'));
  const cleaned = basename.replace(/[^a-zA-Z0-9._-]/g, '_');

  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.startsWith('.')) {
    return `recording.${defaultExt}`;
  }

  if (!cleaned.includes('.') || cleaned.endsWith('.')) {
    return `${cleaned.replace(/\.$/, '')}.${defaultExt}`;
  }

  return cleaned;
};
