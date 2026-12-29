import { verifyAuthToken } from '../services/auth.service.js';
import { createHttpError } from '../utils/validation.util.js';

export const requireAuth = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    console.warn(JSON.stringify({ event: 'auth_rejected', reason: 'missing' }));
    next(
      createHttpError(
        401,
        'AUTHENTICATION_REQUIRED',
        'Authentication required. Provide a valid Bearer token in the Authorization header.'
      )
    );
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    console.warn(JSON.stringify({ event: 'auth_rejected', reason: 'missing' }));
    next(
      createHttpError(
        401,
        'AUTHENTICATION_REQUIRED',
        'Authentication token is missing.'
      )
    );
    return;
  }

  try {
    const { userId } = verifyAuthToken(token);
    req.user = { id: userId };
    next();
  } catch (err) {
    const reason = err?.errorCode === 'TOKEN_EXPIRED' ? 'expired' : 'invalid';
    console.warn(JSON.stringify({ event: 'auth_rejected', reason }));
    next(err);
  }
};
