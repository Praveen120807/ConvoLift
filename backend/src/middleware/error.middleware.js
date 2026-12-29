export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    errorCode: 'NOT_FOUND',
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, _next) => {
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

  if (statusCode >= 500) {
    const path = (req?.originalUrl || req?.url || '').split('?')[0];
    console.error(
      JSON.stringify({
        event: 'api_error',
        method: req?.method || 'UNKNOWN',
        path,
        status: statusCode,
        errorCode,
        errorName: err?.name || 'Error',
      })
    );
  }

  const responseBody = {
    success: false,
    errorCode,
    message,
  };

  if (shouldExposeMessage && err?.details && typeof err.details === 'object') {
    responseBody.error = {
      code: err.details.code || errorCode,
      message: err.details.message || message,
      failureReasons: Array.isArray(err.details.failureReasons)
        ? err.details.failureReasons
        : [],
      failedChecks: Array.isArray(err.details.failedChecks)
        ? err.details.failedChecks
        : [],
      ...(err.details.requestId ? { requestId: err.details.requestId } : {}),
      ...(err.details.attemptId ? { attemptId: err.details.attemptId } : {}),
    };
  }

  res.status(statusCode).json(responseBody);
};
