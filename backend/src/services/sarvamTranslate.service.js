import { env } from '../config/env.js';
import { MAYURA_ENABLED_LANGUAGE_CODES } from '../config/languages.js';
import { createHttpError } from '../utils/validation.util.js';

export const SOURCE_LANGUAGE_CODE = 'en-IN';
export const SUPPORTED_TARGET_LANGUAGES = new Set(MAYURA_ENABLED_LANGUAGE_CODES);
export const MAX_TRANSLATION_CHARS = 1000;

const extractSafeErrorMessage = (rawBody) => {
  if (!rawBody || typeof rawBody !== 'string') return null;
  try {
    const parsed = JSON.parse(rawBody);
    if (parsed && typeof parsed === 'object') {
      if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
        return parsed.error.message;
      }
      if (typeof parsed.message === 'string') return parsed.message;
      if (typeof parsed.detail === 'string') return parsed.detail;
    }
  } catch {
    // Do not leak raw non-JSON upstream bodies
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
        ? `Sarvam rejected the translation request: ${upstreamMessage}`
        : 'Sarvam rejected the translation request.'
    );
  }

  return createHttpError(
    502,
    'SARVAM_API_ERROR',
    upstreamMessage
      ? `Sarvam API returned an error: ${upstreamMessage}`
      : `Sarvam translation service returned an error (HTTP ${statusCode}).`
  );
};

export const validateTranslateInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object containing "text" and "targetLanguage".'
    );
  }

  const rawText = payload.text;
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    throw createHttpError(
      400,
      'EMPTY_TEXT',
      '"text" is required and must be a non-empty string.'
    );
  }

  const text = rawText.trim();
  if (text.length > MAX_TRANSLATION_CHARS) {
    throw createHttpError(
      400,
      'TEXT_TOO_LONG',
      `"text" exceeds the ${MAX_TRANSLATION_CHARS}-character limit for Sarvam Mayura v1 (received ${text.length} characters).`
    );
  }

  const rawLang = payload.targetLanguage;
  if (typeof rawLang !== 'string' || !SUPPORTED_TARGET_LANGUAGES.has(rawLang.trim())) {
    throw createHttpError(
      400,
      'UNSUPPORTED_LANGUAGE',
      `Unsupported targetLanguage "${typeof rawLang === 'string' ? rawLang.trim() : ''}". Allowed values: en-IN, te-IN, hi-IN.`
    );
  }

  return { text, targetLanguage: rawLang.trim() };
};

export const translateFeedbackWithMayura = async (
  { text, targetLanguage },
  fetchImpl = fetch
) => {
  if (targetLanguage === SOURCE_LANGUAGE_CODE) {
    return {
      originalText: text,
      translatedText: text,
      targetLanguage,
      provider: 'English (source)',
    };
  }

  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend. Add it to backend/.env and restart the server.'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamTranslateTimeoutMs);

  let response;
  try {
    response = await fetchImpl(env.sarvamTranslateApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        input: text,
        source_language_code: SOURCE_LANGUAGE_CODE,
        target_language_code: targetLanguage,
        model: env.sarvamTranslateModel,
        mode: env.sarvamTranslateMode,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Mayura v1 translation request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Mayura v1 translation service. Check your internet connection and try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();

  if (!response.ok) {
    throw mapSarvamHttpError(response.status, rawBody);
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam Mayura v1 returned an invalid JSON response.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || typeof parsed.translated_text !== 'string') {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam Mayura v1 response did not contain a valid translated_text field.'
    );
  }

  return {
    originalText: text,
    translatedText: parsed.translated_text,
    targetLanguage,
    provider: 'Sarvam Mayura v1',
  };
};
