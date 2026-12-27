import {
  translateFeedbackWithMayura,
  validateTranslateInput,
} from '../services/sarvamTranslate.service.js';

export const translateFeedback = async (req, res, next) => {
  try {
    const validated = validateTranslateInput(req.body);
    const result = await translateFeedbackWithMayura(validated);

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
