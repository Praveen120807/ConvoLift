export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    errorCode: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (err instanceof SyntaxError && (err?.status === 400 || err?.statusCode === 400)) {
    res.status(400).json({
      success: false,
      errorCode: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
    });
    return;
  }

  const statusCode = Number.isInteger(err?.statusCode)
    ? err.statusCode
    : Number.isInteger(err?.status)
      ? err.status
      : 500;

  const isClientError = statusCode >= 400 && statusCode < 500;
  const shouldExposeMessage = isClientError || err?.expose === true;
  const errorCode = err?.errorCode || (isClientError ? 'BAD_REQUEST' : 'INTERNAL_ERROR');
  const message = shouldExposeMessage
    ? err?.message || 'The request could not be processed.'
    : 'An unexpected server error occurred.';

  if (!shouldExposeMessage) {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    errorCode,
    message,
  });
};
