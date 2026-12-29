import { env } from '../config/env.js';
import { BULBUL_ENABLED_LANGUAGE_CODES } from '../config/languages.js';
import { createHttpError } from '../utils/validation.util.js';

export const MAX_TTS_CHARS = 2500;

/**
 * Valid Bulbul v4 Flash persona IDs mapped per enabled target language.
 * Persona IDs in bulbul:v4-flash use the <name>_<language>_<style> format.
 */
export const DEFAULT_SPEAKERS_BY_LANGUAGE = {
  'en-IN': 'simran_en_customer',
  'hi-IN': 'kavya_hi_conversational',
  'te-IN': 'simran_en_customer',
};

export const SUPPORTED_TTS_LANGUAGES = new Set(BULBUL_ENABLED_LANGUAGE_CODES);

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
        ? `Sarvam rejected the text-to-speech request: ${upstreamMessage}`
        : 'Sarvam rejected the text-to-speech request. Verify the language and speaker ID.'
    );
  }

  return createHttpError(
    502,
    'SARVAM_API_ERROR',
    upstreamMessage
      ? `Sarvam API returned an error: ${upstreamMessage}`
      : `Sarvam text-to-speech service returned an error (HTTP ${statusCode}).`
  );
};

export const validateSpeakInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object containing "text" and "language".'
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
  if (text.length > MAX_TTS_CHARS) {
    throw createHttpError(
      400,
      'TEXT_TOO_LONG',
      `"text" exceeds the ${MAX_TTS_CHARS}-character limit for Sarvam Bulbul v4 Flash (received ${text.length} characters).`
    );
  }

  const rawLanguage = payload.language ?? 'en-IN';
  if (typeof rawLanguage !== 'string' || !SUPPORTED_TTS_LANGUAGES.has(rawLanguage.trim())) {
    throw createHttpError(
      400,
      'UNSUPPORTED_LANGUAGE',
      `Unsupported Bulbul TTS language "${typeof rawLanguage === 'string' ? rawLanguage.trim() : ''}". Enabled verified languages: ${BULBUL_ENABLED_LANGUAGE_CODES.join(', ')}.`
    );
  }

  const language = rawLanguage.trim();
  const speaker = DEFAULT_SPEAKERS_BY_LANGUAGE[language];

  return { text, language, speaker };
};

export const synthesizeSpeechWithBulbul = async (
  { text, language, speaker },
  fetchImpl = fetch
) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend. Add it to backend/.env and restart the server.'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamTtsTimeoutMs);

  let response;
  try {
    response = await fetchImpl(env.sarvamTtsApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        text,
        target_language_code: language,
        model: env.sarvamTtsModel,
        speaker,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Bulbul v4 Flash text-to-speech request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Bulbul v4 Flash text-to-speech service. Check your internet connection and try again.'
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
      'Sarvam Bulbul v4 Flash returned an invalid JSON response.'
    );
  }

  const base64Audio = parsed?.audios?.[0];
  if (typeof base64Audio !== 'string' || base64Audio.trim().length === 0) {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Sarvam Bulbul v4 Flash response did not contain audio data.'
    );
  }

  const audioBuffer = Buffer.from(base64Audio, 'base64');
  if (audioBuffer.length === 0) {
    throw createHttpError(
      502,
      'UNEXPECTED_SARVAM_RESPONSE',
      'Decoded audio from Sarvam Bulbul v4 Flash was empty.'
    );
  }

  return {
    audioBuffer,
    contentType: 'audio/wav',
    speaker,
    language,
    provider: 'Sarvam Bulbul v4 Flash',
  };
};
