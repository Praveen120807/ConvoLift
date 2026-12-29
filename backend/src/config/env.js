import 'dotenv/config';

const parsePositivePort = (rawPort, fallback) => {
  if (rawPort === undefined || rawPort.trim() === '') {
    return fallback;
  }
  const parsed = Number(rawPort);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(`Invalid PORT environment variable: "${rawPort}". Expected an integer between 1 and 65535.`);
  }
  return parsed;
};

const parseAllowedOrigins = (rawOrigins) => {
  if (!rawOrigins || rawOrigins.trim() === '') {
    return ['http://localhost:5173'];
  }
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const env = {
  nodeEnv: process.env.NODE_ENV?.trim() || 'development',
  port: parsePositivePort(process.env.PORT, 5000),
  appName: process.env.APP_NAME?.trim() || 'ConvoLift',
  corsAllowedOrigins: parseAllowedOrigins(process.env.CORS_ALLOWED_ORIGINS),
  sarvamApiKey: process.env.SARVAM_API_KEY?.trim() || '',
  sarvamApiUrl: process.env.SARVAM_API_URL?.trim() || 'https://api.sarvam.ai/speech-to-text',
  sarvamModel: process.env.SARVAM_MODEL?.trim() || 'saaras:v4',
  sarvamMode: process.env.SARVAM_MODE?.trim() || 'verbatim',
  sarvamTimeoutMs: Number(process.env.SARVAM_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_TIMEOUT_MS)
    : 45000,
  sarvamChatApiUrl:
    process.env.SARVAM_CHAT_API_URL?.trim() ||
    'https://api.sarvam.ai/v2/chat/completions',
  sarvamAnalysisModel:
    process.env.SARVAM_ANALYSIS_MODEL?.trim() || 'sarvam-105b',
  sarvamAnalysisTimeoutMs: Number(process.env.SARVAM_ANALYSIS_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_ANALYSIS_TIMEOUT_MS)
    : 60000,
  sarvamTranslateApiUrl:
    process.env.SARVAM_TRANSLATE_API_URL?.trim() ||
    'https://api.sarvam.ai/translate',
  sarvamTranslateModel:
    process.env.SARVAM_TRANSLATE_MODEL?.trim() || 'mayura:v1',
  sarvamTranslateMode:
    process.env.SARVAM_TRANSLATE_MODE?.trim() || 'modern-colloquial',
  sarvamTranslateTimeoutMs: Number(process.env.SARVAM_TRANSLATE_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_TRANSLATE_TIMEOUT_MS)
    : 30000,
  sarvamTtsApiUrl:
    process.env.SARVAM_TTS_API_URL?.trim() ||
    'https://api.sarvam.ai/text-to-speech',
  sarvamTtsModel:
    process.env.SARVAM_TTS_MODEL?.trim() || 'bulbul:v4-flash',
  sarvamTtsTimeoutMs: Number(process.env.SARVAM_TTS_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_TTS_TIMEOUT_MS)
    : 45000,
  sarvamDocAiBaseUrl:
    process.env.SARVAM_DOC_AI_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.sarvam.ai/doc-ai/v1',
  sarvamDocAiTimeoutMs: Number(process.env.SARVAM_DOC_AI_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_DOC_AI_TIMEOUT_MS)
    : 45000,
  sarvamDictateApiUrl:
    process.env.SARVAM_DICTATE_API_URL?.trim() ||
    'https://api.sarvam.ai/v2/dictate',
  sarvamDictateTimeoutMs: Number(process.env.SARVAM_DICTATE_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_DICTATE_TIMEOUT_MS)
    : 45000,
  sarvamPrismApiUrl:
    process.env.SARVAM_PRISM_API_URL?.trim() ||
    'https://api.sarvam.ai/v2/systemone',
  sarvamPrismModel:
    process.env.SARVAM_PRISM_MODEL?.trim() || 'sarvam-prism',
  sarvamPrismTimeoutMs: Number(process.env.SARVAM_PRISM_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_PRISM_TIMEOUT_MS)
    : 30000,
  sarvamGlmModel:
    process.env.SARVAM_GLM_MODEL?.trim() || 'glm5.3-flash',
  sarvamGlmTimeoutMs: Number(process.env.SARVAM_GLM_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_GLM_TIMEOUT_MS)
    : 45000,
  sarvamEmbeddingsApiUrl:
    process.env.SARVAM_EMBEDDINGS_API_URL?.trim() ||
    'https://api.sarvam.ai/v2/embeddings',
  sarvamEmbeddingsModel:
    process.env.SARVAM_EMBEDDINGS_MODEL?.trim() || 'embeddinggemma-2',
  sarvamEmbeddingsTimeoutMs: Number(process.env.SARVAM_EMBEDDINGS_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_EMBEDDINGS_TIMEOUT_MS)
    : 30000,
  sarvamVoicesBaseUrl:
    process.env.SARVAM_VOICES_BASE_URL?.trim().replace(/\/+$/, '') ||
    'https://api.sarvam.ai/voices',
  sarvamVoiceCloneTimeoutMs: Number(process.env.SARVAM_VOICE_CLONE_TIMEOUT_MS) > 0
    ? Number(process.env.SARVAM_VOICE_CLONE_TIMEOUT_MS)
    : 45000,
  upstashRedisRestUrl: process.env.UPSTASH_REDIS_REST_URL?.trim() || '',
  upstashRedisRestToken: process.env.UPSTASH_REDIS_REST_TOKEN?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  trustProxy: process.env.TRUST_PROXY?.trim()
    ? (process.env.TRUST_PROXY.trim() === 'true'
        ? true
        : process.env.TRUST_PROXY.trim() === 'false'
          ? false
          : Number.isInteger(Number(process.env.TRUST_PROXY.trim()))
            ? Number(process.env.TRUST_PROXY.trim())
            : 1)
    : 1,
};

/**
 * Validates required environment variables on startup.
 * Add keys to `requiredKeys` as integrations are introduced.
 */
export const validateEnv = () => {
  const requiredKeys = [];
  const missing = requiredKeys.filter((key) => !process.env[key]?.trim());

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
};
