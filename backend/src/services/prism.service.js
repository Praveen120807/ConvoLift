import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const assertValidUuid = (id, label = 'sessionId') => {
  if (!id || typeof id !== 'string' || !UUID_REGEX.test(id)) {
    throw createHttpError(400, 'INVALID_SESSION_ID', `Invalid ${label} format.`);
  }
};

const toPrismDto = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    reportId: row.reportId,
    model: row.model,
    relevanceChoice: row.relevanceChoice,
    relevanceConfidence: row.relevanceConfidence,
    relevanceProbabilities: row.relevanceProbabilities || {},
    addressesQuestion: row.addressesQuestion || {},
    containsEvidence: row.containsEvidence || {},
    containsExamples: row.containsExamples || {},
    specificityScore: row.specificityScore,
    specificityLevel: row.specificityLevel,
    specificityProbabilities: row.specificityProbabilities || {},
    isLowConfidence: Boolean(row.isLowConfidence),
    needsReview: Boolean(row.needsReview),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

export const assertSessionOwnedForPrism = async ({ sessionId, userId }) => {
  assertValidUuid(sessionId);
  const session = await prisma.interviewSession.findFirst({
    where: { id: sessionId, userId },
    select: {
      id: true,
      report: { select: { id: true, prismDecision: true } },
    },
  });
  if (!session) {
    throw createHttpError(404, 'SESSION_NOT_FOUND', 'Interview session not found.');
  }
  return session;
};

export const savePrismDecisionForSession = async ({
  sessionId,
  userId,
  decision,
}) => {
  const session = await assertSessionOwnedForPrism({ sessionId, userId });
  if (!session.report?.id) {
    return null;
  }

  const saved = await prisma.prismDecision.upsert({
    where: { reportId: session.report.id },
    create: {
      reportId: session.report.id,
      model: decision.model,
      relevanceChoice: decision.relevanceChoice,
      relevanceConfidence: decision.relevanceConfidence,
      relevanceProbabilities: decision.relevanceProbabilities,
      addressesQuestion: decision.addressesQuestion,
      containsEvidence: decision.containsEvidence,
      containsExamples: decision.containsExamples,
      specificityScore: decision.specificityScore,
      specificityLevel: decision.specificityLevel,
      specificityProbabilities: decision.specificityProbabilities,
      isLowConfidence: decision.isLowConfidence,
      needsReview: decision.needsReview,
      rawAnswers: decision.rawAnswers,
    },
    update: {
      model: decision.model,
      relevanceChoice: decision.relevanceChoice,
      relevanceConfidence: decision.relevanceConfidence,
      relevanceProbabilities: decision.relevanceProbabilities,
      addressesQuestion: decision.addressesQuestion,
      containsEvidence: decision.containsEvidence,
      containsExamples: decision.containsExamples,
      specificityScore: decision.specificityScore,
      specificityLevel: decision.specificityLevel,
      specificityProbabilities: decision.specificityProbabilities,
      isLowConfidence: decision.isLowConfidence,
      needsReview: decision.needsReview,
      rawAnswers: decision.rawAnswers,
    },
  });

  return toPrismDto(saved);
};

export const getPrismDecisionForSession = async ({ sessionId, userId }) => {
  const session = await assertSessionOwnedForPrism({ sessionId, userId });
  return toPrismDto(session.report?.prismDecision || null);
};
