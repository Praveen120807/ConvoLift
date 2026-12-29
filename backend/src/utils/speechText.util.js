import { createHttpError } from './validation.util.js';

const UI_CHROME_LABELS = new Set([
  'dashboard',
  'record',
  'report',
  'progress',
  'resume',
  'questions',
  'voice studio',
  'sign out',
  'sign in',
  'log out',
  'login',
  'register',
  'create account',
  'start recording',
  'stop recording',
  'analyse my answer',
  'analyze my answer',
  'loading',
  'loading...',
  'loading…',
  'submit',
  'cancel',
  'delete',
  'confirm delete',
  'preview',
  'listen',
  'pause',
  'settings',
  'profile',
  'ready',
  'standard voice',
  'my voice',
  'generate speech',
]);

const SENSITIVE_PATTERNS = [
  /\b(SARVAM_API_KEY|JWT_SECRET|UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN|DATABASE_URL|DIRECT_URL|passwordHash)\b/i,
  /\bapi-subscription-key\b/i,
  /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/i,
  /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/,
  /\b(postgresql|postgres|mysql|mongodb(?:\+srv)?|redis):\/\/\S+/i,
];

const STRUCTURED_OR_CODE_PATTERNS = [
  /```[\s\S]*```/,
  /^\s*[\[{][\s\S]*"[^"]+"\s*:\s*[\s\S]*[\]}]\s*$/,
  /<\/?[a-z][a-z0-9-]*(\s+[^>]*)?>/i,
  /\b(SELECT\s+.+\s+FROM|INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM)\b/i,
  /^\s*(import|export|const|let|var|function|class)\s+[A-Za-z_$]/,
];

const TECHNICAL_NOISE_PATTERNS = [
  /\b(SYSTEM_PROMPT|IMPORTANT TRANSLATION CONTEXT|STAGE\s+[12]\s+—|SCHEMA:)\b/i,
  /\b(ECONNREFUSED|ETIMEDOUT|ERR_[A-Z0-9_]+|VALIDATION_FAILED|SARVAM_[A-Z_]+_ERROR)\b/,
  /\bHTTP\s+[45]\d{2}\b/i,
  /\b(Request ID|Attempt ID|Failed checks)\s*:/i,
  /\bat\s+[A-Za-z0-9_$.]+\s+\([^)]+:\d+:\d+\)/,
  /^\s*\{\s*"event"\s*:/,
  /^\s*(error|exception|stack\s*trace)\s*:/i,
];

const HAS_LETTER_REGEX = /\p{L}/u;
const ONLY_UUID_OR_HEX_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^(0x)?[0-9a-f]{16,}$/i;

/**
 * Validates that text is genuine, safe, speakable communication-practice content
 * before invoking Sarvam Bulbul TTS or Instant Voice Cloning.
 */
export const validateSpeakableText = (rawText, { maxLength = 2500 } = {}) => {
  if (typeof rawText !== 'string') {
    throw createHttpError(
      400,
      'EMPTY_TEXT',
      '"text" is required and must be a non-empty string.'
    );
  }

  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) {
    throw createHttpError(
      400,
      'EMPTY_TEXT',
      '"text" is required and must be a non-empty string.'
    );
  }

  if (normalized.length < 2) {
    throw createHttpError(
      400,
      'NON_SPEAKABLE_TEXT',
      'Text is too short to convert into speech.'
    );
  }

  if (normalized.length > maxLength) {
    throw createHttpError(
      400,
      'TEXT_TOO_LONG',
      `"text" must not exceed ${maxLength} characters for speech generation.`
    );
  }

  if (!HAS_LETTER_REGEX.test(normalized) || ONLY_UUID_OR_HEX_REGEX.test(normalized)) {
    throw createHttpError(
      400,
      'NON_SPEAKABLE_TEXT',
      'Text does not contain speakable words.'
    );
  }

  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(normalized)) {
      throw createHttpError(
        400,
        'SENSITIVE_CONTENT_BLOCKED',
        'Speech generation is blocked for text containing credentials, tokens, or connection details.'
      );
    }
  }

  for (const pattern of STRUCTURED_OR_CODE_PATTERNS) {
    if (pattern.test(normalized)) {
      throw createHttpError(
        400,
        'STRUCTURED_DATA_BLOCKED',
        'Structured data, HTML, or source code cannot be converted into speech.'
      );
    }
  }

  if (UI_CHROME_LABELS.has(normalized.toLowerCase())) {
    throw createHttpError(
      400,
      'NON_SPEAKABLE_CONTENT',
      'Interface navigation or button labels cannot be converted into speech.'
    );
  }

  for (const pattern of TECHNICAL_NOISE_PATTERNS) {
    if (pattern.test(normalized)) {
      throw createHttpError(
        400,
        'NON_SPEAKABLE_CONTENT',
        'Technical error messages, logs, or internal prompts cannot be converted into speech.'
      );
    }
  }

  return normalized;
};
