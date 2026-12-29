import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';
import {
  SARVAM_TRANSLATE_LANGUAGES,
  SARVAM_TRANSLATE_MODEL,
  hashFormalTranslationSource,
  translateWithSarvamFormal,
  validateFormalTranslateInput,
} from '../services/sarvamFormalTranslate.service.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const listFormalLanguages = (_req, res) => {
  res.status(200).json({
    success: true,
    model: SARVAM_TRANSLATE_MODEL,
    languages: SARVAM_TRANSLATE_LANGUAGES,
  });
};

export const translateFormalFeedback = async (req, res, next) => {
  try {
    const { text, sourceLanguage, targetLanguage, reportId } =
      validateFormalTranslateInput(req.body);

    const sourceHash = hashFormalTranslationSource(text);

    // Check report ownership + PostgreSQL cache if reportId provided
    let verifiedReportId = null;
    if (reportId) {
      if (!UUID_REGEX.test(reportId)) {
        throw createHttpError(400, 'INVALID_REPORT_ID', 'Invalid reportId format.');
      }

      const report = await prisma.interviewReport.findFirst({
        where: { id: reportId, session: { userId: req.user.id } },
        select: { id: true },
      });

      if (!report) {
        throw createHttpError(404, 'REPORT_NOT_FOUND', 'Interview report not found.');
      }
      verifiedReportId = report.id;

      const cached = await prisma.reportTranslation.findUnique({
        where: {
          reportId_targetLanguage_sourceHash: {
            reportId: verifiedReportId,
            targetLanguage,
            sourceHash,
          },
        },
        select: { translatedText: true },
      });

      if (cached) {
        res.status(200).json({
          success: true,
          originalText: text,
          translatedText: cached.translatedText,
          sourceLanguage,
          targetLanguage,
          model: SARVAM_TRANSLATE_MODEL,
          provider: 'Sarvam Translate v1',
          cached: true,
          chunkCount: 0,
        });
        return;
      }
    }

    const result = await translateWithSarvamFormal({
      text,
      sourceLanguage,
      targetLanguage,
    });

    if (verifiedReportId) {
      try {
        await prisma.reportTranslation.upsert({
          where: {
            reportId_targetLanguage_sourceHash: {
              reportId: verifiedReportId,
              targetLanguage,
              sourceHash,
            },
          },
          create: {
            reportId: verifiedReportId,
            targetLanguage,
            sourceText: text,
            sourceHash,
            translatedText: result.translatedText,
            provider: 'Sarvam Translate v1',
          },
          update: {
            translatedText: result.translatedText,
            provider: 'Sarvam Translate v1',
          },
        });
      } catch {
        // Non-fatal cache write failure
      }
    }

    res.status(200).json({
      success: true,
      ...result,
      cached: false,
    });
  } catch (err) {
    next(err);
  }
};
