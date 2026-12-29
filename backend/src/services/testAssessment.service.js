import { prisma } from '../config/prisma.js';
import { createHttpError, isValidUuid } from '../utils/validation.util.js';
import {
  TEST_CATEGORIES,
  TEST_DURATIONS,
  TEST_LANGUAGES,
  TEST_PERSONALITIES,
  TEST_PROFICIENCIES,
} from './sarvamTest.service.js';

export const validateCreateTestInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }

  const language = String(payload.language || 'en-IN').trim();
  if (!TEST_LANGUAGES.includes(language)) {
    throw createHttpError(
      400,
      'INVALID_LANGUAGE',
      `Unsupported test language "${language}". Allowed: ${TEST_LANGUAGES.join(', ')}.`
    );
  }

  const proficiency = String(payload.proficiency || 'Intermediate').trim();
  if (!TEST_PROFICIENCIES.includes(proficiency)) {
    throw createHttpError(
      400,
      'INVALID_PROFICIENCY',
      `Invalid proficiency "${proficiency}". Allowed: ${TEST_PROFICIENCIES.join(', ')}.`
    );
  }

  const category = String(payload.category || 'General Communication').trim();
  if (!TEST_CATEGORIES.includes(category)) {
    throw createHttpError(
      400,
      'INVALID_CATEGORY',
      `Invalid assessment category "${category}".`
    );
  }

  const interviewType = String(payload.interviewType || 'Screening Interview').trim();
  const durationMinutes = TEST_DURATIONS.get(interviewType);
  if (!durationMinutes) {
    throw createHttpError(
      400,
      'INVALID_INTERVIEW_TYPE',
      `Invalid interview type "${interviewType}".`
    );
  }

  const personality = String(payload.personality || 'Professional HR').trim();
  if (!TEST_PERSONALITIES.includes(personality)) {
    throw createHttpError(
      400,
      'INVALID_PERSONALITY',
      `Invalid interviewer personality "${personality}".`
    );
  }

  return { language, proficiency, category, interviewType, durationMinutes, personality };
};

export const createTestAssessment = async ({ userId, config }) => {
  return prisma.testAssessment.create({
    data: {
      userId,
      language: config.language,
      proficiency: config.proficiency,
      category: config.category,
      interviewType: config.interviewType,
      durationMinutes: config.durationMinutes,
      personality: config.personality,
      status: 'CONFIGURED',
    },
    include: { turns: { orderBy: { turnIndex: 'asc' } } },
  });
};

export const getOwnedTestAssessment = async (assessmentId, userId) => {
  if (!isValidUuid(assessmentId)) {
    throw createHttpError(400, 'INVALID_ASSESSMENT_ID', 'Invalid test assessment ID format.');
  }
  const assessment = await prisma.testAssessment.findFirst({
    where: { id: assessmentId.trim(), userId },
    include: { turns: { orderBy: { turnIndex: 'asc' } } },
  });
  if (!assessment) {
    throw createHttpError(404, 'ASSESSMENT_NOT_FOUND', 'Test assessment not found.');
  }
  return assessment;
};

export const listTestAssessmentsForUser = async (userId) => {
  const assessments = await prisma.testAssessment.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { turns: true } },
    },
  });

  const completed = assessments.filter(
    (a) => a.status === 'COMPLETED' && typeof a.overallScore === 'number'
  );
  const scores = completed.map((a) => a.overallScore);
  const latestScore = completed[0]?.overallScore ?? null;
  const bestScore = scores.length > 0 ? Math.max(...scores) : null;

  // Skill-wise average trends across completed assessments
  const skillSums = new Map();
  const skillCounts = new Map();
  for (const a of completed) {
    if (a.skillScores && typeof a.skillScores === 'object') {
      for (const [k, v] of Object.entries(a.skillScores)) {
        const s = typeof v?.score === 'number' ? v.score : null;
        if (s !== null) {
          skillSums.set(k, (skillSums.get(k) || 0) + s);
          skillCounts.set(k, (skillCounts.get(k) || 0) + 1);
        }
      }
    }
  }
  const skillAverages = {};
  for (const [k, sum] of skillSums.entries()) {
    skillAverages[k] = Math.round(sum / skillCounts.get(k));
  }

  return {
    assessments: assessments.map((a) => ({
      id: a.id,
      language: a.language,
      proficiency: a.proficiency,
      category: a.category,
      interviewType: a.interviewType,
      durationMinutes: a.durationMinutes,
      personality: a.personality,
      status: a.status,
      overallScore: a.overallScore,
      assessedProficiency: a.assessedProficiency,
      elapsedSeconds: a.elapsedSeconds,
      turnCount: a._count?.turns ?? 0,
      createdAt: a.createdAt,
      endedAt: a.endedAt,
    })),
    summary: {
      totalCompleted: completed.length,
      latestScore,
      bestScore,
      skillAverages,
    },
  };
};

export const saveOpeningTurnForAssessment = async ({
  assessmentId,
  userId,
  question,
}) => {
  await getOwnedTestAssessment(assessmentId, userId);
  return prisma.$transaction(async (tx) => {
    await tx.testAssessment.update({
      where: { id: assessmentId },
      data: { status: 'IN_PROGRESS', startedAt: new Date() },
    });
    const turn = await tx.testTurn.create({
      data: {
        assessmentId,
        turnIndex: 1,
        interviewerQuestion: question,
      },
    });
    return turn;
  });
};

export const recordAnswerAndNextTurn = async ({
  assessmentId,
  userId,
  turnIndex,
  candidateTranscript,
  detectedLanguage,
  audioDurationSeconds,
  speechMetrics,
  elapsedSeconds,
  nextQuestion = null,
  closingStatement = null,
}) => {
  await getOwnedTestAssessment(assessmentId, userId);

  return prisma.$transaction(async (tx) => {
    await tx.testTurn.updateMany({
      where: { assessmentId, turnIndex },
      data: {
        candidateTranscript,
        detectedLanguage: detectedLanguage || null,
        audioDurationSeconds:
          typeof audioDurationSeconds === 'number' ? Math.round(audioDurationSeconds) : null,
        speechMetrics: speechMetrics || null,
        answeredAt: new Date(),
      },
    });

    if (closingStatement) {
      await tx.testAssessment.update({
        where: { id: assessmentId },
        data: {
          status: 'COMPLETING',
          closingStatement,
          elapsedSeconds: Math.max(0, Math.round(elapsedSeconds || 0)),
        },
      });
      return { nextTurn: null };
    }

    await tx.testAssessment.update({
      where: { id: assessmentId },
      data: {
        elapsedSeconds: Math.max(0, Math.round(elapsedSeconds || 0)),
      },
    });

    const nextTurn = await tx.testTurn.create({
      data: {
        assessmentId,
        turnIndex: turnIndex + 1,
        interviewerQuestion: nextQuestion,
      },
    });
    return { nextTurn };
  });
};

export const finalizeTestAssessment = async ({
  assessmentId,
  userId,
  elapsedSeconds,
  evaluation,
}) => {
  await getOwnedTestAssessment(assessmentId, userId);
  return prisma.testAssessment.update({
    where: { id: assessmentId },
    data: {
      status: 'COMPLETED',
      endedAt: new Date(),
      elapsedSeconds: Math.max(0, Math.round(elapsedSeconds || 0)),
      overallScore: evaluation.overallScore,
      assessedProficiency: evaluation.assessedProficiency,
      summaryMessage: evaluation.summaryMessage,
      skillScores: evaluation.skillScores,
      strongestResponses: evaluation.strongestResponses,
      weakestResponses: evaluation.weakestResponses,
      grammarMistakes: evaluation.grammarMistakes,
      vocabularySuggestions: evaluation.vocabularySuggestions,
      pronunciationObservations: evaluation.pronunciationObservations,
      communicationWeaknesses: evaluation.communicationWeaknesses,
      structureImprovements: evaluation.structureImprovements,
      recommendations: evaluation.recommendations,
    },
    include: { turns: { orderBy: { turnIndex: 'asc' } } },
  });
};
