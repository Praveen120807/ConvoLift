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
