import { randomUUID } from 'node:crypto';
import { createHttpError, isValidUuid } from '../utils/validation.util.js';

export const ALLOWED_CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];
const CATEGORY_LOOKUP = new Map(
  ALLOWED_CATEGORIES.map((category) => [category.toLowerCase(), category])
);

const MAX_QUESTION_LENGTH = 500;

/**
 * Temporary in-memory stores for development only.
 * Data resets whenever the server restarts.
 * Replace these Maps with PostgreSQL queries in the database phase.
 */
const sessionsStore = new Map();
const reportsStore = new Map();

const assertValidSessionId = (sessionId) => {
  if (!isValidUuid(sessionId)) {
    throw createHttpError(
      400,
      'INVALID_SESSION_ID',
      'Invalid sessionId format. Expected a valid UUID.'
    );
  }
  return sessionId.trim();
};

export const validateCreateSessionInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object with "question" and "category".'
    );
  }

  const rawQuestion = payload.question;
  if (typeof rawQuestion !== 'string' || rawQuestion.trim().length === 0) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      '"question" is required and must be a non-empty string.'
    );
  }

  const question = rawQuestion.trim();
  if (question.length > MAX_QUESTION_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"question" must not exceed ${MAX_QUESTION_LENGTH} characters.`
    );
  }

  const rawCategory = payload.category;
  if (typeof rawCategory !== 'string' || rawCategory.trim().length === 0) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"category" is required. Allowed values: ${ALLOWED_CATEGORIES.join(', ')}.`
    );
  }

  const canonicalCategory = CATEGORY_LOOKUP.get(rawCategory.trim().toLowerCase());
  if (!canonicalCategory) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `Invalid category "${rawCategory.trim()}". Allowed values: ${ALLOWED_CATEGORIES.join(', ')}.`
    );
  }

  return { question, category: canonicalCategory };
};

export const createSession = ({ question, category }) => {
  const now = new Date().toISOString();
  const session = {
    id: randomUUID(),
    question,
    category,
    status: 'CREATED',
    createdAt: now,
    updatedAt: now,
    reportId: null,
  };

  sessionsStore.set(session.id, session);
  return session;
};

export const getSessionById = (sessionId) => {
  const id = assertValidSessionId(sessionId);
  const session = sessionsStore.get(id);

  if (!session) {
    throw createHttpError(
      404,
      'SESSION_NOT_FOUND',
      `No session found with ID "${id}".`
    );
  }

  return session;
};

export const listSessions = () => {
  return Array.from(sessionsStore.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};

export const getReportBySessionId = (sessionId) => {
  const id = assertValidSessionId(sessionId);

  if (!sessionsStore.has(id)) {
    throw createHttpError(
      404,
      'SESSION_NOT_FOUND',
      `No session found with ID "${id}".`
    );
  }

  const report = reportsStore.get(id);
  if (!report) {
    throw createHttpError(
      404,
      'REPORT_NOT_FOUND',
      `No report is available yet for session "${id}".`
    );
  }

  return report;
};
