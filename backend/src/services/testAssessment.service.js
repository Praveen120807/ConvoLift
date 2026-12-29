import { prisma } from '../config/prisma.js';
import { LANGUAGE_BY_CODE } from '../config/languages.js';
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

const NINE_DIMENSIONS = [
  { key: 'fluency', label: 'Fluency' },
  { key: 'grammar', label: 'Grammar' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'pronunciation', label: 'Pronunciation' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'structure', label: 'Structure' },
  { key: 'listening', label: 'Listening' },
  { key: 'followUp', label: 'Follow-up responses' },
];

const getLanguageName = (code) =>
  LANGUAGE_BY_CODE.get(code)?.name || code || 'English';

/**
 * Computes rich, user-scoped analytics for the Communication Growth Dashboard.
 * Never infers language from transcripts and never treats missing scores as zero.
 */
export const getTestAnalyticsForUser = async (userId) => {
  const rows = await prisma.testAssessment.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    include: {
      _count: { select: { turns: true } },
    },
  });

  const toAssessmentDto = (a) => ({
    id: a.id,
    language: a.language,
    languageName: getLanguageName(a.language),
    proficiency: a.proficiency,
    category: a.category,
    interviewType: a.interviewType,
    durationMinutes: a.durationMinutes,
    personality: a.personality,
    status: a.status,
    overallScore: typeof a.overallScore === 'number' ? a.overallScore : null,
    assessedProficiency: a.assessedProficiency || null,
    elapsedSeconds: a.elapsedSeconds ?? 0,
    turnCount: a._count?.turns ?? 0,
    createdAt: a.createdAt,
    endedAt: a.endedAt,
  });

  const completedAsc = rows.filter(
    (a) => a.status === 'COMPLETED' && typeof a.overallScore === 'number'
  );
  const completedCount = completedAsc.length;
  const latest = completedCount > 0 ? completedAsc[completedCount - 1] : null;
  const previous = completedCount > 1 ? completedAsc[completedCount - 2] : null;
  const scores = completedAsc.map((a) => a.overallScore);
  const bestScore = scores.length > 0 ? Math.max(...scores) : null;
  const averageScore =
    scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
      : null;

  const overview = {
    totalCompleted: completedCount,
    latestScore: latest ? latest.overallScore : null,
    previousScore: previous ? previous.overallScore : null,
    bestScore,
    averageScore,
    scoreDelta:
      latest && previous ? latest.overallScore - previous.overallScore : null,
  };

  const scoreTrends = completedAsc.map((a) => ({
    id: a.id,
    date: a.endedAt || a.createdAt,
    language: a.language,
    languageName: getLanguageName(a.language),
    category: a.category,
    proficiency: a.proficiency,
    overallScore: a.overallScore,
    durationMinutes: a.durationMinutes,
    elapsedSeconds: a.elapsedSeconds ?? 0,
  }));

  // 1. Language-wise performance (strictly persisted a.language, only languages with >=1 completed)
  const langMap = new Map();
  for (const a of completedAsc) {
    if (!langMap.has(a.language)) {
      langMap.set(a.language, []);
    }
    langMap.get(a.language).push(a);
  }
  const languageBreakdown = [];
  for (const [code, list] of langMap.entries()) {
    const langScores = list.map((x) => x.overallScore);
    const newest = list[list.length - 1];
    languageBreakdown.push({
      language: code,
      languageName: getLanguageName(code),
      count: list.length,
      averageScore: Math.round(
        langScores.reduce((s, v) => s + v, 0) / langScores.length
      ),
      highestScore: Math.max(...langScores),
      latestScore: newest.overallScore,
      lastAssessmentDate: newest.endedAt || newest.createdAt,
      assessments: [...list].reverse().map(toAssessmentDto),
    });
  }
  languageBreakdown.sort((a, b) => b.count - a.count);

  // 2. Nine-dimension skill analysis (never treats missing scores as zero)
  const nineDimensions = NINE_DIMENSIONS.map(({ key, label }) => {
    const history = [];
    for (const a of completedAsc) {
      const rawScore = a.skillScores?.[key]?.score;
      if (typeof rawScore === 'number' && Number.isFinite(rawScore)) {
        history.push({
          assessmentId: a.id,
          date: a.endedAt || a.createdAt,
          score: rawScore,
          language: a.language,
          languageName: getLanguageName(a.language),
          category: a.category,
        });
      }
    }
    const latestEntry = history.length > 0 ? history[history.length - 1] : null;
    const prevEntry = history.length > 1 ? history[history.length - 2] : null;
    return {
      key,
      label,
      latestScore: latestEntry ? latestEntry.score : null,
      previousScore: prevEntry ? prevEntry.score : null,
      delta:
        latestEntry && prevEntry ? latestEntry.score - prevEntry.score : null,
      history,
    };
  });

  // 3. Category-wise performance (only categories with >=1 completed)
  const catMap = new Map();
  for (const a of completedAsc) {
    if (!catMap.has(a.category)) {
      catMap.set(a.category, []);
    }
    catMap.get(a.category).push(a);
  }
  const categoryBreakdown = [];
  for (const [category, list] of catMap.entries()) {
    const catScores = list.map((x) => x.overallScore);
    const newest = list[list.length - 1];
    categoryBreakdown.push({
      category,
      count: list.length,
      averageScore: Math.round(
        catScores.reduce((s, v) => s + v, 0) / catScores.length
      ),
      bestScore: Math.max(...catScores),
      latestScore: newest.overallScore,
    });
  }
  categoryBreakdown.sort((a, b) => b.count - a.count);

  const assessments = [...rows].reverse().map(toAssessmentDto);

  return {
    overview,
    scoreTrends,
    languageBreakdown,
    nineDimensions,
    categoryBreakdown,
    assessments,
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
