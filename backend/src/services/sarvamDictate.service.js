import { env } from '../config/env.js';
import {
  normalizeMimeType,
  sanitizeFilename,
} from '../utils/audio.util.js';
import { createHttpError } from '../utils/validation.util.js';

const mapDictateError = (statusCode, rawBody) => {
  let detail = null;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || parsed?.detail || null;
  } catch {
    // Do not expose raw non-JSON upstream payloads
  }

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam Dictate authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Dictate rate limit reached. Please wait a moment and try again.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      detail
        ? `Sarvam Dictate rejected the request: ${detail}`
        : 'Sarvam Dictate rejected the audio request.'
    );
  }
  return createHttpError(
    502,
    'SARVAM_DICTATE_ERROR',
    detail
      ? `Sarvam Dictate returned an error: ${detail}`
      : `Sarvam Dictate returned an error (HTTP ${statusCode}).`
  );
};

const normalizeCorrections = (rawCorrections) => {
  if (!Array.isArray(rawCorrections)) return [];
  return rawCorrections
    .filter((item) => item && typeof item === 'object')
    .slice(0, 100)
    .map((item) => ({
      heard: typeof item.heard === 'string' ? item.heard : '',
      wrote: typeof item.wrote === 'string' ? item.wrote : '',
      source: typeof item.source === 'string' ? item.source : 'dictate',
    }))
    .filter((item) => item.heard || item.wrote);
};

/**
 * Calls Sarvam Dictate REST API (POST /v2/dictate) for short audio clips (<= 30s).
 * Returns original verbatim transcript alongside cleaned text, degraded flag,
 * corrections metadata, and usage info.
 */
export const dictateAudioWithSarvam = async (
  { buffer, originalName, mimeType, languageCode = 'en-IN' },
  fetchImpl = fetch
) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }

  const normalizedMime = normalizeMimeType(mimeType) || 'audio/webm';
  const safeName = sanitizeFilename(originalName || 'recording.webm');

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: normalizedMime }), safeName);
  if (typeof languageCode === 'string' && languageCode.trim().length > 0) {
    form.append('language_code', languageCode.trim());
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.sarvamDictateTimeoutMs
  );

  let response;
  try {
    response = await fetchImpl(env.sarvamDictateApiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Dictate request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Dictate service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapDictateError(response.status, rawBody);
  }

  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_DICTATE_RESPONSE',
      'Sarvam Dictate returned an invalid JSON response.'
    );
  }

  const originalTranscript =
    typeof data?.transcript === 'string' ? data.transcript : '';
  const refinedText =
    typeof data?.text === 'string' ? data.text : originalTranscript;
  const degraded =
    typeof data?.degraded === 'string' && data.degraded.trim().length > 0
      ? data.degraded.trim()
      : null;

  return {
    requestId: typeof data?.request_id === 'string' ? data.request_id : null,
    model: typeof data?.model === 'string' ? data.model : null,
    originalTranscript,
    refinedText,
    languageCode:
      typeof data?.language_code === 'string' ? data.language_code : null,
    degraded,
    corrections: normalizeCorrections(data?.corrections),
    usage:
      data?.usage && typeof data.usage === 'object' && !Array.isArray(data.usage)
        ? data.usage
        : null,
    provider: 'Sarvam Dictate',
  };
};
