import { env } from '../config/env.js';
import { LANGUAGE_BY_CODE } from '../config/languages.js';
import {
  isSupportedAudioMimeType,
  normalizeMimeType,
  sanitizeFilename,
} from '../utils/audio.util.js';
import { createHttpError } from '../utils/validation.util.js';

export const validateSttLanguage = (rawLanguageCode) => {
  if (rawLanguageCode === undefined || rawLanguageCode === null) {
    return null; // Auto-detect
  }
  const trimmed = String(rawLanguageCode).trim();
  if (!trimmed || trimmed.toLowerCase() === 'auto' || trimmed.toLowerCase() === 'unknown') {
    return null; // Auto-detect
  }
  const entry = LANGUAGE_BY_CODE.get(trimmed);
  if (!entry || !entry.stt) {
    throw createHttpError(
      400,
      'UNSUPPORTED_LANGUAGE',
      `Unsupported speech-to-text language "${trimmed}".`
    );
  }
  return entry.code;
};

const extractSafeErrorMessage = (rawBody) => {
  if (!rawBody || typeof rawBody !== 'string') {
    return null;
  }

  try {
    const parsed = JSON.parse(rawBody);
    if (parsed && typeof parsed === 'object') {
      if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
        return parsed.error.message;
      }
      if (typeof parsed.message === 'string') {
        return parsed.message;
      }
      if (typeof parsed.detail === 'string') {
        return parsed.detail;
      }
    }
  } catch {
    // Do not leak raw non-JSON upstream response bodies
  }

  return null;
};

const mapSarvamHttpError = (statusCode, rawBody) => {
  const upstreamMessage = extractSafeErrorMessage(rawBody);

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam API authentication failed. Verify that SARVAM_API_KEY in backend/.env is valid and active.'
    );
  }

  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam API rate limit reached. Please wait a moment and try again.'
    );
  }

  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      upstreamMessage
        ? `Sarvam rejected the audio request: ${upstreamMessage}`
        : 'Sarvam rejected the audio request. Ensure the recording is a supported audio format and within the REST API duration limit (30 seconds).'
    );
  }

  return createHttpError(
    502,
    'SARVAM_API_ERROR',
    upstreamMessage
      ? `Sarvam API returned an error: ${upstreamMessage}`
      : `Sarvam speech-to-text service returned an error (HTTP ${statusCode}).`
  );
};

export const transcribeWithSarvam = async (file, { languageCode = null } = {}) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend. Add it to backend/.env and restart the server.'
    );
  }

  if (!file || !file.buffer || file.size === 0 || file.buffer.length === 0) {
    throw createHttpError(400, 'EMPTY_AUDIO_FILE', 'The uploaded audio file is empty.');
  }

  const mimeType = normalizeMimeType(file.mimetype);
  if (!isSupportedAudioMimeType(mimeType)) {
    throw createHttpError(
      415,
      'UNSUPPORTED_AUDIO_FORMAT',
      `Unsupported audio format (${mimeType || 'unknown'}).`
    );
  }

  const validatedLanguage = validateSttLanguage(languageCode);
  const safeFilename = sanitizeFilename(file.originalname, mimeType);

  const formData = new FormData();
  const audioBlob = new Blob([file.buffer], { type: mimeType });
  formData.append('file', audioBlob, safeFilename);
  formData.append('model', env.sarvamModel);
  formData.append('mode', env.sarvamMode);
  if (validatedLanguage) {
    formData.append('language_code', validatedLanguage);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamTimeoutMs);

  let response;
  try {
    response = await fetch(env.sarvamApiUrl, {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        Accept: 'application/json',
      },
      body: formData,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam speech-to-text request timed out. Please retry with a shorter recording.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam AI speech-to-text service. Check your internet connection and try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();

  if (!response.ok) {
    throw mapSarvamHttpError(response.status, rawBody);
  }

  if (!rawBody || rawBody.trim().length === 0) {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam returned an empty response.'
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam returned an invalid JSON response.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.transcript !== 'string') {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam response did not contain a valid transcript field.'
    );
  }

  const detectedLanguage =
    typeof parsed.language_code === 'string' && parsed.language_code.trim()
      ? parsed.language_code.trim()
      : null;

  return {
    transcript: parsed.transcript,
    provider: 'Sarvam Saaras v4',
    languageCode: detectedLanguage || validatedLanguage || null,
    requestedLanguageCode: validatedLanguage,
    detectedLanguageMode: validatedLanguage ? 'explicit' : 'auto',
    requestId: typeof parsed.request_id === 'string' ? parsed.request_id : null,
  };
};
