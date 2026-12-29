import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';
import { env } from '../config/env.js';

export const RATE_LIMIT_CONFIG = {
  perMinute: { max: 5, window: '1 m', windowMs: 60 * 1000 },
  perDay: { max: 30, window: '1 d', windowMs: 24 * 60 * 60 * 1000 },
  globalDaily: { max: 100, window: '1 d', windowMs: 24 * 60 * 60 * 1000 },
};

/**
 * Local development-only in-memory fixed-window limiter.
 * NEVER used when NODE_ENV === 'production'.
 */
export const createInMemoryLimiter = ({
  max,
  windowMs,
  nowFn = () => Date.now(),
}) => {
  const buckets = new Map();

  return {
    async limit(identifier) {
      const now = nowFn();
      const existing = buckets.get(identifier);

      if (!existing || now >= existing.resetAt) {
        const nextBucket = { count: 1, resetAt: now + windowMs };
        buckets.set(identifier, nextBucket);
        return {
          success: true,
          limit: max,
          remaining: Math.max(0, max - 1),
          reset: nextBucket.resetAt,
        };
      }

      if (existing.count >= max) {
        return {
          success: false,
          limit: max,
          remaining: 0,
          reset: existing.resetAt,
        };
      }

      existing.count += 1;
      return {
        success: true,
        limit: max,
        remaining: Math.max(0, max - existing.count),
        reset: existing.resetAt,
      };
    },
    _reset() {
      buckets.clear();
    },
  };
};

const createRedisLimiters = (redisUrl, redisToken) => {
  const redis = new Redis({
    url: redisUrl,
    token: redisToken,
  });

  return {
    perMinute: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(
        RATE_LIMIT_CONFIG.perMinute.max,
        RATE_LIMIT_CONFIG.perMinute.window
      ),
      prefix: 'convolift:rl:ip-min',
      analytics: false,
    }),
    perDay: new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(
        RATE_LIMIT_CONFIG.perDay.max,
        RATE_LIMIT_CONFIG.perDay.window
      ),
      prefix: 'convolift:rl:ip-day',
      analytics: false,
    }),
    globalDaily: new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(
        RATE_LIMIT_CONFIG.globalDaily.max,
        RATE_LIMIT_CONFIG.globalDaily.window
      ),
      prefix: 'convolift:rl:global-day',
      analytics: false,
    }),
  };
};

const sendRateLimitExceeded = (res, { errorCode, message, result }) => {
  const now = Date.now();
  const resetMs = Number.isFinite(result.reset) ? result.reset : now + 60000;
  const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));

  res.setHeader('Retry-After', String(retryAfterSeconds));
  res.setHeader('X-RateLimit-Limit', String(result.limit));
  res.setHeader('X-RateLimit-Remaining', '0');
  res.setHeader('X-RateLimit-Reset', String(resetMs));

  console.warn(
    JSON.stringify({
      event: 'rate_limit_exceeded',
      errorCode,
      limit: result.limit,
    })
  );

  res.status(429).json({
    success: false,
    errorCode,
    message,
    limit: result.limit,
    remaining: 0,
    retryAfterSeconds,
    resetAt: new Date(resetMs).toISOString(),
  });
};

const sendLimiterUnavailable = (res) => {
  res.status(503).json({
    success: false,
    errorCode: 'RATE_LIMITER_UNAVAILABLE',
    message:
      'AI endpoints are temporarily unavailable because rate limiting could not be verified. Please try again later.',
  });
};

/**
 * Extracts client IP strictly from Express's trusted proxy resolution.
 * Never reads arbitrary client-supplied headers directly.
 */
const getClientIp = (req) => {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw).trim();
};

export const createAiRateLimitMiddleware = ({
  limiters,
  nodeEnv = env.nodeEnv,
  redisConfigured,
} = {}) => {
  return async (req, res, next) => {
    const isProduction = nodeEnv === 'production';

    if (!limiters || (isProduction && !redisConfigured)) {
      console.error(
        JSON.stringify({
          event: 'rate_limiter_unavailable',
          errorCode: 'RATE_LIMITER_UNAVAILABLE',
          errorName: 'LimiterNotConfigured',
        })
      );
      sendLimiterUnavailable(res);
      return;
    }

    const clientIp = getClientIp(req);

    try {
      // 1. Per-IP per-minute check (5 req / min)
      const minuteResult = await limiters.perMinute.limit(clientIp);
      if (!minuteResult.success) {
        sendRateLimitExceeded(res, {
          errorCode: 'RATE_LIMIT_PER_MINUTE',
          message: `Too many AI requests. Limit is ${minuteResult.limit} requests per minute per IP.`,
          result: minuteResult,
        });
        return;
      }

      // 2 & 3. Run per-IP daily and global daily checks in parallel to save 1 Redis round-trip
      const [dayResult, globalResult] = await Promise.all([
        limiters.perDay.limit(clientIp),
        limiters.globalDaily.limit('global'),
      ]);

      if (!dayResult.success) {
        sendRateLimitExceeded(res, {
          errorCode: 'RATE_LIMIT_PER_DAY',
          message: `Daily AI request limit reached. Limit is ${dayResult.limit} requests per day per IP.`,
          result: dayResult,
        });
        return;
      }

      if (!globalResult.success) {
        sendRateLimitExceeded(res, {
          errorCode: 'RATE_LIMIT_GLOBAL_DAY',
          message: `Global daily AI request quota reached. Limit is ${globalResult.limit} requests per day across the application.`,
          result: globalResult,
        });
        return;
      }

      res.setHeader('X-RateLimit-Limit', String(minuteResult.limit));
      res.setHeader('X-RateLimit-Remaining', String(minuteResult.remaining));
      res.setHeader('X-RateLimit-Reset', String(minuteResult.reset));

      next();
    } catch (err) {
      // Fail closed on Redis errors in all environments when Redis is active
      console.error(
        JSON.stringify({
          event: 'rate_limiter_unavailable',
          errorCode: 'RATE_LIMITER_UNAVAILABLE',
          errorName: err?.name || 'Error',
        })
      );
      sendLimiterUnavailable(res);
    }
  };
};

// Initialize singleton limiters from environment configuration
const hasRedisCredentials = Boolean(
  env.upstashRedisRestUrl && env.upstashRedisRestToken
);

let defaultLimiters = null;

if (hasRedisCredentials) {
  defaultLimiters = createRedisLimiters(
    env.upstashRedisRestUrl,
    env.upstashRedisRestToken
  );
} else if (env.nodeEnv !== 'production') {
  console.warn(
    '[RateLimit] UPSTASH_REDIS_REST_URL/TOKEN not set. Using local in-memory fallback (development only).'
  );
  defaultLimiters = {
    perMinute: createInMemoryLimiter(RATE_LIMIT_CONFIG.perMinute),
    perDay: createInMemoryLimiter(RATE_LIMIT_CONFIG.perDay),
    globalDaily: createInMemoryLimiter(RATE_LIMIT_CONFIG.globalDaily),
  };
} else {
  console.error(
    '[RateLimit] UPSTASH_REDIS_REST_URL/TOKEN missing in production. AI endpoints will fail closed with HTTP 503.'
  );
}

export const aiRateLimiter = createAiRateLimitMiddleware({
  limiters: defaultLimiters,
  nodeEnv: env.nodeEnv,
  redisConfigured: hasRedisCredentials,
});
