import {
  analyzeTranscriptWithSarvam,
  validateAnalyzeInput,
} from '../services/sarvamAnalysis.service.js';

export const analyzeAnswer = async (req, res, next) => {
  try {
    const validated = validateAnalyzeInput(req.body);
    const result = await analyzeTranscriptWithSarvam(validated);

    res.status(200).json({
      success: true,
      provider: result.provider,
      model: result.model,
      analysis: result.analysis,
    });
  } catch (err) {
    next(err);
  }
};
