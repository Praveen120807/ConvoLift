import app from './src/app.js';
import { env, validateEnv } from './src/config/env.js';

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]', reason);
  process.exit(1);
});

validateEnv();

const server = app.listen(env.port, () => {
  console.log(`[${env.appName}] Server running on http://localhost:${env.port} (${env.nodeEnv})`);
});

server.on('error', (err) => {
  console.error('[Server Error]', err);
  process.exit(1);
});

const shutdown = (signal) => {
  console.log(`[${env.appName}] Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.log(`[${env.appName}] Server closed.`);
    process.exit(0);
  });

  // Force exit if connections hang open
  setTimeout(() => {
    console.error(`[${env.appName}] Forced shutdown after timeout.`);
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
