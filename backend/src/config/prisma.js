import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis;

/**
 * Singleton PrismaClient instance to reuse connections across
 * dev hot-reloads and warm Vercel serverless invocations.
 */
export const prisma =
  globalForPrisma.__convoliftPrisma ||
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['error', 'warn'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.__convoliftPrisma = prisma;
}

export default prisma;
