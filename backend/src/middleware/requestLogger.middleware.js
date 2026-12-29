/**
 * Lightweight structured HTTP request logger.
 * Emits single-line JSON to stdout for Vercel Runtime Logs.
 * Never logs headers, cookies, JWTs, IPs, query strings, bodies, or audio.
 */
export const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const path = (req.originalUrl || req.url || '').split('?')[0];
    const status = res.statusCode;

    if (req.method === 'GET' && path === '/api/health' && status < 400) {
      return;
    }

    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

    console.log(
      JSON.stringify({
        event: 'http_request',
        method: req.method,
        path,
        status,
        durationMs: Math.round(durationMs * 100) / 100,
      })
    );
  });

  next();
};
