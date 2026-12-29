import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

export const SARVAM_TRANSLATE_MODEL = 'sarvam-translate:v1';
export const SARVAM_TRANSLATE_MAX_CHARS = 2000;

/**
 * All 22 scheduled Indian languages + English (en-IN) supported by sarvam-translate:v1.
 */
export const SARVAM_TRANSLATE_LANGUAGES = [
  { code: 'as-IN', name: 'Assamese', nativeName: 'অসমীয়া' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'brx-IN', name: 'Bodo', nativeName: 'बड़ो' },
  { code: 'doi-IN', name: 'Dogri', nativeName: 'डोगरी' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'ks-IN', name: 'Kashmiri', nativeName: 'كٲشُر' },
  { code: 'kok-IN', name: 'Konkani', nativeName: 'कोंकणी' },
  { code: 'mai-IN', name: 'Maithili', nativeName: 'मैथिली' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'mni-IN', name: 'Manipuri (Meiteilon)', nativeName: 'মৈতৈলোন্' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'ne-IN', name: 'Nepali', nativeName: 'नेपाली' },
  { code: 'od-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'sa-IN', name: 'Sanskrit', nativeName: 'संस्कृतम्' },
  { code: 'sat-IN', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'sd-IN', name: 'Sindhi', nativeName: 'سنڌي' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'ur-IN', name: 'Urdu', nativeName: 'اردو' },
];

export const ALLOWED_SOURCE_CODES = new Set([
  'en-IN',
  ...SARVAM_TRANSLATE_LANGUAGES.map((l) => l.code),
]);

export const ALLOWED_TARGET_CODES = new Set(
  SARVAM_TRANSLATE_LANGUAGES.map((l) => l.code)
);

/**
 * Namespaced SHA-256 hash ensures sarvam-translate:v1 cache entries NEVER collide
 * with existing Mayura v1 entries in ReportTranslation.
 */
export const hashFormalTranslationSource = (text) =>
  crypto
    .createHash('sha256')
    .update(`${SARVAM_TRANSLATE_MODEL}::${String(text || '').trim()}`)
    .digest('hex');

export const validateFormalTranslateInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object with "text" and "targetLanguage".'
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

  const sourceLanguage =
    typeof payload.sourceLanguage === 'string' && payload.sourceLanguage.trim()
      ? payload.sourceLanguage.trim()
      : 'en-IN';
  if (!ALLOWED_SOURCE_CODES.has(sourceLanguage)) {
    throw createHttpError(
      400,
      'UNSUPPORTED_SOURCE_LANGUAGE',
      `Unsupported source language "${sourceLanguage}".`
    );
  }

  const targetLanguage =
    typeof payload.targetLanguage === 'string'
      ? payload.targetLanguage.trim()
      : '';
  if (!ALLOWED_TARGET_CODES.has(targetLanguage)) {
    throw createHttpError(
      400,
      'UNSUPPORTED_LANGUAGE',
      `Unsupported target language "${targetLanguage}" for sarvam-translate:v1.`
    );
  }

  const reportId =
    typeof payload.reportId === 'string' && payload.reportId.trim()
      ? payload.reportId.trim()
      : null;

  return {
    text: rawText.trim(),
    sourceLanguage,
    targetLanguage,
    reportId,
  };
};

/**
 * Splits long text safely into chunks <= maxLen characters (preferring sentence
 * then whitespace boundaries so meaning is preserved across chunks).
 */
export const splitTextIntoChunks = (
  text,
  maxLen = SARVAM_TRANSLATE_MAX_CHARS
) => {
  const trimmed = String(text || '').trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  const chunks = [];
  let remaining = trimmed;

  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let splitAt = Math.max(
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
      slice.lastIndexOf('\n')
    );

    if (splitAt < maxLen * 0.4) {
      splitAt = slice.lastIndexOf(' ');
    }
    if (splitAt <= 0) {
      splitAt = maxLen;
    } else if (slice[splitAt] !== ' ' && slice[splitAt] !== '\n') {
      splitAt += 1;
    }

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining.length > 0) {
    chunks.push(remaining);
  }
  return chunks;
};

const mapTranslateError = (statusCode, rawBody) => {
  let detail = null;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || parsed?.detail || null;
  } catch {
    // Do not leak raw non-JSON upstream payloads
  }

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam Translate authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Translate rate limit reached. Please wait and try again.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      detail
        ? `Sarvam Translate rejected the request: ${detail}`
        : 'Sarvam Translate rejected the translation request.'
    );
  }
  return createHttpError(
    502,
    'SARVAM_TRANSLATE_ERROR',
    detail
      ? `Sarvam Translate returned an error: ${detail}`
      : `Sarvam Translate returned an error (HTTP ${statusCode}).`
  );
};

const translateSingleChunk = async (
  { chunk, sourceLanguage, targetLanguage },
  fetchImpl
) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.sarvamTranslateTimeoutMs
  );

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
        input: chunk,
        source_language_code: sourceLanguage,
        target_language_code: targetLanguage,
        model: SARVAM_TRANSLATE_MODEL,
        mode: 'formal',
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Translate request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Translate service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapTranslateError(response.status, rawBody);
  }

  let data;
  try {
    data = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_TRANSLATE_RESPONSE',
      'Sarvam Translate returned an invalid JSON response.'
    );
  }

  if (typeof data?.translated_text !== 'string') {
    throw createHttpError(
      502,
      'INVALID_TRANSLATE_RESPONSE',
      'Sarvam Translate response did not include translated_text.'
    );
  }

  return data.translated_text;
};

export const translateWithSarvamFormal = async (
  { text, sourceLanguage = 'en-IN', targetLanguage },
  fetchImpl = fetch
) => {
  const chunks = splitTextIntoChunks(text, SARVAM_TRANSLATE_MAX_CHARS);
  const translatedChunks = [];

  for (const chunk of chunks) {
    const out = await translateSingleChunk(
      { chunk, sourceLanguage, targetLanguage },
      fetchImpl
    );
    translatedChunks.push(out);
  }

  return {
    originalText: text,
    translatedText: translatedChunks.join(' '),
    sourceLanguage,
    targetLanguage,
    model: SARVAM_TRANSLATE_MODEL,
    provider: 'Sarvam Translate v1',
    chunkCount: chunks.length,
  };
};
