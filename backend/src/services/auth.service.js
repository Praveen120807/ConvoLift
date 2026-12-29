import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 100;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

const normalizeEmail = (rawEmail) => {
  if (typeof rawEmail !== 'string') return '';
  return rawEmail.trim().toLowerCase();
};

const toSafeUserDto = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt.toISOString(),
  updatedAt: user.updatedAt.toISOString(),
});

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    throw createHttpError(
      500,
      'MISSING_JWT_SECRET',
      'JWT_SECRET is not configured on the backend.'
    );
  }
  return env.jwtSecret;
};

export const signAuthToken = (userId) => {
  const secret = getJwtSecret();
  return jwt.sign({ sub: userId }, secret, {
    expiresIn: env.jwtExpiresIn,
  });
};

export const verifyAuthToken = (token) => {
  const secret = getJwtSecret();
  try {
    const decoded = jwt.verify(token, secret);
    if (!decoded || typeof decoded !== 'object' || typeof decoded.sub !== 'string') {
      throw createHttpError(401, 'INVALID_TOKEN', 'Authentication token is invalid.');
    }
    return { userId: decoded.sub };
  } catch (err) {
    if (err?.expose === true) throw err;
    if (err?.name === 'TokenExpiredError') {
      throw createHttpError(401, 'TOKEN_EXPIRED', 'Authentication token has expired.');
    }
    throw createHttpError(401, 'INVALID_TOKEN', 'Authentication token is invalid.');
  }
};

export const registerUser = async (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }

  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!rawName) {
    throw createHttpError(400, 'VALIDATION_ERROR', '"name" is required.');
  }
  if (rawName.length > MAX_NAME_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"name" must not exceed ${MAX_NAME_LENGTH} characters.`
    );
  }

  const email = normalizeEmail(payload.email);
  if (!email || !EMAIL_REGEX.test(email)) {
    throw createHttpError(400, 'VALIDATION_ERROR', 'A valid email address is required.');
  }

  const password = typeof payload.password === 'string' ? payload.password : '';
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
    );
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`
    );
  }

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw createHttpError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email address already exists.'
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        name: rawName,
        email,
        passwordHash,
      },
      select: SAFE_USER_SELECT,
    });

    const token = signAuthToken(user.id);
    return { user: toSafeUserDto(user), token };
  } catch (err) {
    if (err?.expose === true) throw err;
    if (err?.code === 'P2002') {
      throw createHttpError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email address already exists.'
      );
    }
    console.error('[Auth Error]', err?.code || err?.name || 'UnknownError');
    throw createHttpError(500, 'DATABASE_ERROR', 'Could not create user account.');
  }
};

export const loginUser = async (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }

  const email = normalizeEmail(payload.email);
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!email || !password) {
    throw createHttpError(400, 'VALIDATION_ERROR', 'Email and password are required.');
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });

    if (!user || !user.passwordHash) {
      throw createHttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw createHttpError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const token = signAuthToken(user.id);
    return { user: toSafeUserDto(user), token };
  } catch (err) {
    if (err?.expose === true) throw err;
    console.error('[Auth Error]', err?.code || err?.name || 'UnknownError');
    throw createHttpError(500, 'DATABASE_ERROR', 'Could not verify credentials.');
  }
};

export const getUserProfile = async (userId) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw createHttpError(401, 'INVALID_TOKEN', 'Authenticated user no longer exists.');
    }

    return toSafeUserDto(user);
  } catch (err) {
    if (err?.expose === true) throw err;
    console.error('[Auth Error]', err?.code || err?.name || 'UnknownError');
    throw createHttpError(500, 'DATABASE_ERROR', 'Could not load user profile.');
  }
};
