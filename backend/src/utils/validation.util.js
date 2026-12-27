const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const createHttpError = (statusCode, errorCode, message) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.errorCode = errorCode;
  err.expose = true;
  return err;
};

export const isValidUuid = (value) => {
  return typeof value === 'string' && UUID_V4_REGEX.test(value.trim());
};
