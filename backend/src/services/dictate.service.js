import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const assertValidUuid = (id, label = 'sessionId') => {
  if (!id || typeof id !== 'string' || !UUID_REGEX.test(id)) {
    throw createHttpError(400, 'INVALID_SESSION_ID', `Invalid ${label} format.`);
  }
};

const toRefinementDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    sessionId: row.sessionId,
    originalTranscript: row.originalTranscript,
    refinedText: row.refinedText,
    languageCode: row.languageCode,
    degraded: row.degraded,
    corrections: Array.isArray(row.corrections) ? row.corrections : [],
    usage: row.usage && typeof row.usage === 'object' ? row.usage : null,
    provider: row.provider,
    model: row.model,
    requestId: row.requestId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

/**
 * Verifies session ownership and upserts Dictate refinement SEPARATELY from
 * the original Saaras v4 Transcription record.
 */
export const saveRefinementForSession = async ({
  sessionId,
  userId,
  refinement,
}) => {
  assertValidUuid(sessionId);

  const session = await prisma.interviewSession.findFirst({
    where: { id: sessionId, userId },
    select: { id: true },
  });

  if (!session) {
    throw createHttpError(404, 'SESSION_NOT_FOUND', 'Interview session not found.');
  }

  const saved = await prisma.transcriptRefinement.upsert({
    where: { sessionId },
    create: {
      sessionId,
      originalTranscript: refinement.originalTranscript,
      refinedText: refinement.refinedText,
      languageCode: refinement.languageCode,
      degraded: refinement.degraded,
      corrections: refinement.corrections,
      usage: refinement.usage,
      provider: refinement.provider || 'Sarvam Dictate',
      model: refinement.model,
      requestId: refinement.requestId,
    },
    update: {
      originalTranscript: refinement.originalTranscript,
      refinedText: refinement.refinedText,
      languageCode: refinement.languageCode,
      degraded: refinement.degraded,
      corrections: refinement.corrections,
      usage: refinement.usage,
      provider: refinement.provider || 'Sarvam Dictate',
      model: refinement.model,
      requestId: refinement.requestId,
    },
  });

  return toRefinementDto(saved);
};

export const getRefinementForSession = async ({ sessionId, userId }) => {
  assertValidUuid(sessionId);

  const session = await prisma.interviewSession.findFirst({
    where: { id: sessionId, userId },
    select: { id: true, refinement: true },
  });

  if (!session) {
    throw createHttpError(404, 'SESSION_NOT_FOUND', 'Interview session not found.');
  }

  return toRefinementDto(session.refinement);
};
