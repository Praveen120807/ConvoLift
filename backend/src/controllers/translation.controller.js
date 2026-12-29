import {
  translateFeedbackWithMayura,
  validateTranslateInput,
} from '../services/sarvamTranslate.service.js';
import {
  getCachedReportTranslation,
  saveReportTranslation,
} from '../services/session.service.js';

export const translateFeedback = async (req, res, next) => {
  try {
    const validated = validateTranslateInput(req.body);
    const rawReportId = req.body?.reportId;
    const reportId =
      typeof rawReportId === 'string' && rawReportId.trim().length > 0
        ? rawReportId.trim()
        : null;

    if (reportId && validated.targetLanguage !== 'en-IN') {
      const cached = await getCachedReportTranslation({
        reportId,
        userId: req.user.id,
        targetLanguage: validated.targetLanguage,
        sourceText: validated.text,
      });

      if (cached) {
        res.status(200).json({
          success: true,
          originalText: cached.sourceText,
          translatedText: cached.translatedText,
          targetLanguage: cached.targetLanguage,
          provider: cached.provider,
          cached: true,
        });
        return;
      }
    }

    const result = await translateFeedbackWithMayura(validated);

    if (reportId && validated.targetLanguage !== 'en-IN') {
      await saveReportTranslation({
        reportId,
        userId: req.user.id,
        targetLanguage: validated.targetLanguage,
        sourceText: validated.text,
        translatedText: result.translatedText,
        provider: result.provider,
      });
    }

    res.status(200).json({
      success: true,
      originalText: result.originalText,
      translatedText: result.translatedText,
      targetLanguage: result.targetLanguage,
      provider: result.provider,
    });
  } catch (err) {
    next(err);
  }
};
