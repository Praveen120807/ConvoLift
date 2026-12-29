import { env } from '../config/env.js';
import {
  VOICE_CLONE_LANGUAGE_CODES,
  VOICE_CLONE_RECOMMENDED_RANGE,
} from '../config/languages.js';
import {
  normalizeMimeType,
  sanitizeFilename,
} from '../utils/audio.util.js';
import { createHttpError } from '../utils/validation.util.js';

export const SUPPORTED_CLONE_LANGUAGES = VOICE_CLONE_LANGUAGE_CODES;

const SUPPORTED_LANG_SET = new Set(SUPPORTED_CLONE_LANGUAGES);
export const MAX_CLONE_TEXT_LENGTH = 1000;

const requireApiKey = () => {
  if (!env.sarvamApiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }
  return env.sarvamApiKey;
};

const safeStringArray = (value) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean).slice(0, 12)
    : [];

const mapVoiceError = (statusCode, rawBody) => {
  let detail = null;
  let providerCode = null;
  let failureReasons = [];
  let failedChecks = [];
  let requestId = null;
  let attemptId = null;

  try {
    const parsed = JSON.parse(rawBody);
    const errObj =
      parsed?.error && typeof parsed.error === 'object' ? parsed.error : parsed;
    detail =
      (typeof errObj?.message === 'string' && errObj.message.trim()) ||
      (typeof parsed?.message === 'string' && parsed.message.trim()) ||
      (typeof parsed?.detail === 'string' && parsed.detail.trim()) ||
      null;
    providerCode =
      (typeof errObj?.code === 'string' && errObj.code.trim()) || null;
    failureReasons = safeStringArray(
      errObj?.failure_reasons ?? parsed?.failure_reasons
    );
    failedChecks = safeStringArray(
      errObj?.failed_checks ?? parsed?.failed_checks
    );
    requestId =
      (typeof errObj?.request_id === 'string' && errObj.request_id.trim()) ||
      (typeof parsed?.request_id === 'string' && parsed.request_id.trim()) ||
      null;
    attemptId =
      (typeof errObj?.attempt_id === 'string' && errObj.attempt_id.trim()) ||
      (typeof parsed?.attempt_id === 'string' && parsed.attempt_id.trim()) ||
      null;
  } catch {
    // Do not leak raw non-JSON upstream payloads
  }

  const attachDetails = (httpErr, fallbackCode) => {
    const hasDetails =
      providerCode ||
      failureReasons.length > 0 ||
      failedChecks.length > 0 ||
      requestId ||
      attemptId;
    if (hasDetails) {
      httpErr.details = {
        code: providerCode || fallbackCode,
        message: detail || httpErr.message,
        failureReasons,
        failedChecks,
        requestId,
        attemptId,
      };
    }
    return httpErr;
  };

  if (statusCode === 401 || statusCode === 403) {
    return attachDetails(
      createHttpError(
        401,
        'INVALID_API_KEY',
        'Sarvam Voice Cloning authentication failed. Verify SARVAM_API_KEY and beta account access.'
      ),
      'INVALID_API_KEY'
    );
  }
  if (statusCode === 429) {
    return attachDetails(
      createHttpError(
        429,
        'SARVAM_RATE_LIMITED',
        'Sarvam Voice Cloning rate limit reached. Please wait and try again.'
      ),
      'SARVAM_RATE_LIMITED'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    const effectiveCode = providerCode || 'SARVAM_REQUEST_REJECTED';
    const baseMessage = detail
      ? `Sarvam Voice Cloning rejected the request: ${detail}`
      : `Sarvam Voice Cloning rejected the request. Use ${VOICE_CLONE_RECOMMENDED_RANGE} of clean single-speaker audio.`;
    const message =
      failureReasons.length > 0
        ? `${baseMessage} (${failureReasons.join(' ')})`
        : baseMessage;
    return attachDetails(
      createHttpError(statusCode, effectiveCode, message),
      effectiveCode
    );
  }
  if (statusCode === 404) {
    return attachDetails(
      createHttpError(
        404,
        'VOICE_NOT_FOUND',
        'Cloned voice was not found on Sarvam.'
      ),
      'VOICE_NOT_FOUND'
    );
  }
  return attachDetails(
    createHttpError(
      502,
      'SARVAM_VOICE_ERROR',
      detail
        ? `Sarvam Voice Cloning returned an error: ${detail}`
        : `Sarvam Voice Cloning returned an error (HTTP ${statusCode}).`
    ),
    'SARVAM_VOICE_ERROR'
  );
};

const fetchWithTimeout = async (url, options, fetchImpl = fetch) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.sarvamVoiceCloneTimeoutMs
  );
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Voice Cloning request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Voice Cloning service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

export const validateCloneLanguage = (language) => {
  const normalized =
    typeof language === 'string' && language.trim() ? language.trim() : 'en-IN';
  if (!SUPPORTED_LANG_SET.has(normalized)) {
    throw createHttpError(
      400,
      'UNSUPPORTED_LANGUAGE',
      `Unsupported language "${normalized}". Allowed: ${SUPPORTED_CLONE_LANGUAGES.join(', ')}.`
    );
  }
  return normalized;
};

export const validateCloneText = (text) => {
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw createHttpError(
      400,
      'EMPTY_TEXT',
      '"text" is required and must be a non-empty string.'
    );
  }
  const trimmed = text.trim();
  if (trimmed.length > MAX_CLONE_TEXT_LENGTH) {
    throw createHttpError(
      400,
      'TEXT_TOO_LONG',
      `"text" must not exceed ${MAX_CLONE_TEXT_LENGTH} characters for voice cloning.`
    );
  }
  return trimmed;
};

/**
 * Beta: Creates a saved voice profile via POST /voices/create.
 * Never logs reference audio bytes or metadata.
 */
export const createClonedVoiceWithSarvam = async (
  { buffer, originalName, mimeType, name, language = 'en-IN' },
  fetchImpl = fetch
) => {
  const apiKey = requireApiKey();
  const validLang = validateCloneLanguage(language);
  const safeName = sanitizeFilename(originalName || 'reference.wav');
  const normalizedMime = normalizeMimeType(mimeType) || 'audio/wav';
  const displayName = String(name || 'My ConvoLift Voice').trim().slice(0, 80) || 'My ConvoLift Voice';

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: normalizedMime }), safeName);
  form.append('name', displayName);
  form.append('language', validLang);
  form.append('remove_background_noise', 'true');

  const response = await fetchWithTimeout(
    `${env.sarvamVoicesBaseUrl}/create`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: form,
    },
    fetchImpl
  );

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapVoiceError(response.status, rawBody);
  }

  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_VOICE_RESPONSE',
      'Sarvam Voice Cloning returned an invalid JSON response.'
    );
  }

  const voiceId =
    data?.id || data?.voice_id || data?.data?.id || data?.data?.voice_id;
  if (!voiceId || typeof voiceId !== 'string') {
    throw createHttpError(
      502,
      'INVALID_VOICE_RESPONSE',
      'Sarvam Voice Cloning did not return a voice identifier.'
    );
  }

  return {
    voiceId,
    name: displayName,
    language: validLang,
  };
};

/**
 * Beta: Generates speech using a saved voice_id via POST /voices/clone.
 * Supports both direct binary audio and base64 JSON response envelopes.
 */
export const generateClonedSpeechWithSarvam = async (
  { voiceId, text, languageCode = 'en-IN' },
  fetchImpl = fetch
) => {
  const apiKey = requireApiKey();
  const validText = validateCloneText(text);
  const validLang = validateCloneLanguage(languageCode);

  const form = new FormData();
  form.append('voice_id', voiceId);
  form.append('text', validText);
  form.append('language_code', validLang);

  const response = await fetchWithTimeout(
    `${env.sarvamVoicesBaseUrl}/clone`,
    {
      method: 'POST',
      headers: {
        Accept: 'audio/wav, application/json',
        'api-subscription-key': apiKey,
      },
      body: form,
    },
    fetchImpl
  );

  if (!response.ok) {
    const rawBody = await response.text();
    throw mapVoiceError(response.status, rawBody);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    const data = await response.json();
    const base64Audio =
      (Array.isArray(data?.audios) && data.audios[0]) || data?.audio;
    if (!base64Audio || typeof base64Audio !== 'string') {
      throw createHttpError(
        502,
        'INVALID_VOICE_RESPONSE',
        'Sarvam Voice Cloning did not return audio data.'
      );
    }
    return {
      audioBuffer: Buffer.from(base64Audio, 'base64'),
      contentType: 'audio/wav',
    };
  }

  return {
    audioBuffer: Buffer.from(await response.arrayBuffer()),
    contentType: contentType || 'audio/wav',
  };
};

/**
 * Beta: Deletes a saved voice profile via DELETE /voices/delete/:voice_id.
 */
export const deleteClonedVoiceWithSarvam = async (voiceId, fetchImpl = fetch) => {
  const apiKey = requireApiKey();
  const response = await fetchWithTimeout(
    `${env.sarvamVoicesBaseUrl}/delete/${encodeURIComponent(voiceId)}`,
    {
      method: 'DELETE',
      headers: {
        'api-subscription-key': apiKey,
      },
    },
    fetchImpl
  );

  // 204 No Content or 404 (already deleted upstream) both succeed cleanly
  if (response.status === 204 || response.status === 200 || response.status === 404) {
    return { deleted: true };
  }

  const rawBody = await response.text();
  throw mapVoiceError(response.status, rawBody);
};
