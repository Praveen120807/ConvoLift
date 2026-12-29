import { createHash } from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { createHttpError, isValidUuid } from '../utils/validation.util.js';
import { extractFillerWords } from '../utils/fillerWords.util.js';
import { detectRecurringMistakes } from '../utils/recurringMistakes.util.js';

export const ALLOWED_CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];
const CATEGORY_LOOKUP = new Map(
  ALLOWED_CATEGORIES.map((category) => [category.toLowerCase(), category])
);

const MAX_QUESTION_LENGTH = 500;

const NON_SCORABLE_STATUSES = new Set([
  'IRRELEVANT',
  'INSUFFICIENT_INFORMATION',
]);

const SESSION_SELECT = {
  id: true,
  question: true,
  category: true,
  status: true,
  durationSeconds: true,
  createdAt: true,
  updatedAt: true,
  transcription: {
    select: {
      transcript: true,
    },
  },
  report: {
    select: {
      id: true,
      relevanceStatus: true,
      overallScore: true,
      grammarCorrections: true,
      vocabularySuggestions: true,
    },
  },
};

const toSessionDto = (record) => {
  const grammarIssuesCount = Array.isArray(record.report?.grammarCorrections)
    ? record.report.grammarCorrections.length
    : 0;
  const vocabularyIssuesCount = Array.isArray(record.report?.vocabularySuggestions)
    ? record.report.vocabularySuggestions.length
    : 0;
  const fillerStats = extractFillerWords(record.transcription?.transcript ?? '');

  return {
    id: record.id,
    question: record.question,
    category: record.category,
    status: record.status,
    durationSeconds: record.durationSeconds ?? 1,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    reportId: record.report?.id ?? null,
    overallScore: record.report?.overallScore ?? null,
    relevanceStatus: record.report?.relevanceStatus ?? null,
    observed: {
      grammarIssues: grammarIssuesCount,
      vocabularyIssues: vocabularyIssuesCount,
      fillerWords: fillerStats.totalCount,
    },
  };
};

const toReportDto = (record, sessionMeta = null) => {
  const isNonScorable = NON_SCORABLE_STATUSES.has(record.relevanceStatus);
  const transcription = sessionMeta?.transcription
    ? {
        transcript: sessionMeta.transcription.transcript,
        languageCode: sessionMeta.transcription.languageCode ?? null,
        provider: sessionMeta.transcription.provider ?? 'Sarvam Saaras v4',
        requestId: sessionMeta.transcription.requestId ?? null,
      }
    : null;

  const fillerAnalysis = extractFillerWords(transcription?.transcript ?? '');

  return {
    id: record.id,
    sessionId: record.sessionId,
    question: sessionMeta?.question ?? null,
    category: sessionMeta?.category ?? null,
    durationSeconds: sessionMeta?.durationSeconds ?? 1,
    sessionStatus: sessionMeta?.status ?? null,
    transcription,
    fillerWords: fillerAnalysis.fillers,
    fillerAnalysis,
    provider: record.provider,
    model: record.model,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    analysis: {
      relevance: {
        status: record.relevanceStatus,
        score: record.relevanceScore,
        reason: record.relevanceReason,
        addressed: record.addressedPoints,
        missing: record.missingPoints,
      },
      overallScore: isNonScorable ? null : record.overallScore,
      categoryScores: isNonScorable
        ? null
        : {
            grammar: record.grammarScore,
            vocabulary: record.vocabularyScore,
            clarity: record.clarityScore,
            relevance: record.relevanceCatScore,
            structure: record.structureScore,
            completeness: record.completenessScore,
          },
      message: record.message,
      strengths: record.strengths,
      grammarCorrections: record.grammarCorrections,
      vocabularySuggestions: record.vocabularySuggestions,
      weakSentences: record.weakSentences,
      improvedAnswer: record.improvedAnswer,
      recommendations: record.recommendations,
    },
  };
};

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

const hashSourceText = (text) =>
  createHash('sha256').update(text.trim(), 'utf8').digest('hex');

const toSafeDatabaseError = (err) => {
  if (err?.expose === true && Number.isInteger(err?.statusCode)) {
    return err;
  }
  console.error('[Database Error]', err?.code || err?.name || 'UnknownError');
  return createHttpError(
    500,
    'DATABASE_ERROR',
    'A database error occurred while processing the request.'
  );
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

export const createSession = async ({ question, category, userId }) => {
  try {
    const record = await prisma.interviewSession.create({
      data: {
        question,
        category,
        status: 'CREATED',
        userId,
      },
      select: SESSION_SELECT,
    });
    return toSessionDto(record);
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const getSessionById = async (sessionId, userId) => {
  const id = assertValidSessionId(sessionId);

  try {
    const record = await prisma.interviewSession.findFirst({
      where: { id, userId },
      select: SESSION_SELECT,
    });

    if (!record) {
      throw createHttpError(
        404,
        'SESSION_NOT_FOUND',
        `No session found with ID "${id}".`
      );
    }

    return toSessionDto(record);
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const listSessions = async (userId) => {
  try {
    const records = await prisma.interviewSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: SESSION_SELECT,
    });
    return records.map(toSessionDto);
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const getRecurringMistakesForUser = async (userId) => {
  try {
    const sessions = await prisma.interviewSession.findMany({
      where: {
        userId,
        report: { isNot: null },
      },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        createdAt: true,
        question: true,
        category: true,
        transcription: {
          select: { transcript: true },
        },
        report: {
          select: {
            grammarCorrections: true,
            vocabularySuggestions: true,
            weakSentences: true,
          },
        },
      },
    });

    return detectRecurringMistakes(sessions);
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const getReportBySessionId = async (sessionId, userId) => {
  const id = assertValidSessionId(sessionId);

  try {
    const session = await prisma.interviewSession.findFirst({
      where: { id, userId },
      select: {
        id: true,
        question: true,
        category: true,
        durationSeconds: true,
        status: true,
        transcription: {
          select: {
            transcript: true,
            languageCode: true,
            provider: true,
            requestId: true,
          },
        },
      },
    });

    if (!session) {
      throw createHttpError(
        404,
        'NOT_FOUND',
        `No session found with ID "${id}".`
      );
    }

    const report = await prisma.interviewReport.findUnique({
      where: { sessionId: id },
    });

    if (!report) {
      throw createHttpError(
        404,
        'REPORT_NOT_FOUND',
        `No report is available yet for session "${id}".`
      );
    }

    return toReportDto(report, session);
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const saveTranscriptionForSession = async ({
  sessionId,
  userId,
  transcript,
  languageCode = null,
  requestId = null,
  provider = 'Sarvam Saaras v4',
  audioMime = null,
  audioSize = null,
}) => {
  const id = assertValidSessionId(sessionId);

  try {
    return await prisma.$transaction(async (tx) => {
      const existingSession = await tx.interviewSession.findFirst({
        where: { id, userId },
        select: { id: true },
      });

      if (!existingSession) {
        throw createHttpError(
          404,
          'SESSION_NOT_FOUND',
          `No session found with ID "${id}".`
        );
      }

      const transcription = await tx.transcription.upsert({
        where: { sessionId: id },
        create: {
          sessionId: id,
          transcript,
          languageCode,
          requestId,
          provider,
          audioMime,
          audioSize,
        },
        update: {
          transcript,
          languageCode,
          requestId,
          provider,
          audioMime,
          audioSize,
        },
      });

      const updatedSession = await tx.interviewSession.update({
        where: { id },
        data: { status: 'TRANSCRIBED' },
        select: SESSION_SELECT,
      });

      return {
        transcription,
        session: toSessionDto(updatedSession),
      };
    });
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const saveReportForSession = async ({
  sessionId,
  userId,
  analysis,
  provider = 'Sarvam 105B',
  model = 'sarvam-105b',
}) => {
  const id = assertValidSessionId(sessionId);
  const relevance = analysis.relevance;
  const isNonScorable = NON_SCORABLE_STATUSES.has(relevance.status);
  const cs = isNonScorable ? null : analysis.categoryScores;

  const reportData = {
    relevanceStatus: relevance.status,
    relevanceScore: relevance.score,
    relevanceReason: relevance.reason,
    addressedPoints: relevance.addressed ?? [],
    missingPoints: relevance.missing ?? [],
    overallScore: isNonScorable ? null : analysis.overallScore,
    grammarScore: isNonScorable ? null : (cs?.grammar ?? null),
    vocabularyScore: isNonScorable ? null : (cs?.vocabulary ?? null),
    clarityScore: isNonScorable ? null : (cs?.clarity ?? null),
    relevanceCatScore: isNonScorable ? null : (cs?.relevance ?? null),
    structureScore: isNonScorable ? null : (cs?.structure ?? null),
    completenessScore: isNonScorable ? null : (cs?.completeness ?? null),
    message: analysis.message ?? null,
    strengths: isNonScorable ? [] : (analysis.strengths ?? []),
    grammarCorrections: isNonScorable ? [] : (analysis.grammarCorrections ?? []),
    vocabularySuggestions: isNonScorable ? [] : (analysis.vocabularySuggestions ?? []),
    weakSentences: isNonScorable ? [] : (analysis.weakSentences ?? []),
    improvedAnswer: isNonScorable ? '' : (analysis.improvedAnswer ?? ''),
    recommendations: analysis.recommendations ?? [],
    provider,
    model,
  };

  try {
    return await prisma.$transaction(async (tx) => {
      const existingSession = await tx.interviewSession.findFirst({
        where: { id, userId },
        select: { id: true },
      });

      if (!existingSession) {
        throw createHttpError(
          404,
          'SESSION_NOT_FOUND',
          `No session found with ID "${id}".`
        );
      }

      const savedReport = await tx.interviewReport.upsert({
        where: { sessionId: id },
        create: {
          sessionId: id,
          ...reportData,
        },
        update: reportData,
      });

      const updatedSession = await tx.interviewSession.update({
        where: { id },
        data: { status: isNonScorable ? 'NEEDS_RETRY' : 'COMPLETED' },
        select: SESSION_SELECT,
      });

      return {
        report: toReportDto(savedReport),
        session: toSessionDto(updatedSession),
      };
    });
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const markSessionAnalysisFailed = async (sessionId, userId) => {
  if (!isValidUuid(sessionId) || !userId) return;
  try {
    await prisma.interviewSession.updateMany({
      where: { id: sessionId.trim(), userId },
      data: { status: 'ANALYSIS_FAILED' },
    });
  } catch (err) {
    console.error('[Database Error] Could not mark session ANALYSIS_FAILED:', err?.code || err?.name);
  }
};

export const getCachedReportTranslation = async ({
  reportId,
  userId,
  targetLanguage,
  sourceText,
}) => {
  if (!isValidUuid(reportId) || !targetLanguage || targetLanguage === 'en-IN') {
    return null;
  }

  try {
    const report = await prisma.interviewReport.findFirst({
      where: {
        id: reportId.trim(),
        session: { userId },
      },
      select: { id: true },
    });

    if (!report) {
      throw createHttpError(404, 'NOT_FOUND', 'Report not found.');
    }

    const sourceHash = hashSourceText(sourceText);
    const cached = await prisma.reportTranslation.findUnique({
      where: {
        reportId_targetLanguage_sourceHash: {
          reportId: report.id,
          targetLanguage,
          sourceHash,
        },
      },
    });

    return cached;
  } catch (err) {
    throw toSafeDatabaseError(err);
  }
};

export const saveReportTranslation = async ({
  reportId,
  userId,
  targetLanguage,
  sourceText,
  translatedText,
  provider = 'Sarvam Mayura v1',
}) => {
  if (!isValidUuid(reportId) || !targetLanguage || targetLanguage === 'en-IN') {
    return null;
  }

  try {
    const report = await prisma.interviewReport.findFirst({
      where: {
        id: reportId.trim(),
        session: { userId },
      },
      select: { id: true },
    });

    if (!report) {
      return null;
    }

    const trimmedSource = sourceText.trim();
    const sourceHash = hashSourceText(trimmedSource);

    return await prisma.reportTranslation.upsert({
      where: {
        reportId_targetLanguage_sourceHash: {
          reportId: report.id,
          targetLanguage,
          sourceHash,
        },
      },
      create: {
        reportId: report.id,
        targetLanguage,
        sourceText: trimmedSource,
        sourceHash,
        translatedText,
        provider,
      },
      update: {
        translatedText,
        provider,
      },
    });
  } catch (err) {
    console.error('[Database Error] Could not cache translation:', err?.code || err?.name);
    return null;
  }
};
