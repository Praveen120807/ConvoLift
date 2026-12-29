import {
  analyzeTranscriptWithSarvam,
  validateAnalyzeInput,
} from '../services/sarvamAnalysis.service.js';
import {
  getSessionById,
  markSessionAnalysisFailed,
  saveReportForSession,
} from '../services/session.service.js';
import { extractFillerWords } from '../utils/fillerWords.util.js';

export const analyzeAnswer = async (req, res, next) => {
  const rawSessionId = req.body?.sessionId;
  const sessionId =
    typeof rawSessionId === 'string' && rawSessionId.trim().length > 0
      ? rawSessionId.trim()
      : null;

  let sessionValidated = false;

  try {
    const validated = validateAnalyzeInput(req.body);

    // Verify session exists and belongs to authenticated user BEFORE spending Sarvam 105B credits
    if (sessionId) {
      await getSessionById(sessionId, req.user.id);
      sessionValidated = true;
    }

    const result = await analyzeTranscriptWithSarvam(validated);

    if (sessionId) {
      await saveReportForSession({
        sessionId,
        userId: req.user.id,
        analysis: result.analysis,
        provider: result.provider,
        model: result.model,
      });
    }

    const fillerAnalysis = extractFillerWords(validated.transcript);

    res.status(200).json({
      success: true,
      provider: result.provider,
      model: result.model,
      analysis: result.analysis,
      fillerWords: fillerAnalysis.fillers,
      fillerAnalysis,
    });
  } catch (err) {
    if (sessionValidated && sessionId) {
      await markSessionAnalysisFailed(sessionId, req.user.id);
    }
    next(err);
  }
};
