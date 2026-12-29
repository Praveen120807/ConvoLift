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

const buildNonEvaluableTranslationReport = (sourceLanguage) => ({
  relevance: {
    status: 'INSUFFICIENT_INFORMATION',
    score: 0,
    reason: `An English translation was unavailable for this ${sourceLanguage} answer, so English communication evaluation was skipped to avoid misleading feedback.`,
    addressed: [],
    missing: ['English translation unavailable for evaluation'],
  },
  overallScore: null,
  categoryScores: null,
  message: `Your original ${sourceLanguage} transcript has been preserved safely. Please retry when translation is available, or re-record in English for immediate communication scoring.`,
  strengths: [],
  grammarCorrections: [],
  vocabularySuggestions: [],
  weakSentences: [],
  improvedAnswer: '',
  recommendations: [
    'Your original transcript was preserved and was not replaced.',
    'Retry translating and evaluating this answer when Sarvam Translate is available.',
    'Alternatively, practise answering this prompt in English for full grammar and vocabulary feedback.',
  ],
});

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

    const isNonEnglish =
      Boolean(validated.sourceLanguage) &&
      validated.sourceLanguage !== 'en-IN' &&
      validated.sourceLanguage !== 'unknown';

    // Case C: Non-English answer without an English translation — never silently evaluate untranslated text
    if (isNonEnglish && !validated.englishTranslation) {
      const nonEvaluableAnalysis = buildNonEvaluableTranslationReport(
        validated.sourceLanguage
      );
      if (sessionId) {
        await saveReportForSession({
          sessionId,
          userId: req.user.id,
          analysis: nonEvaluableAnalysis,
          provider: 'ConvoLift Translation Guard',
          model: 'none',
        });
      }

      res.status(200).json({
        success: true,
        provider: 'ConvoLift Translation Guard',
        model: 'none',
        analysis: nonEvaluableAnalysis,
        fillerWords: [],
        fillerAnalysis: extractFillerWords(''),
        evaluationMetadata: {
          sourceLanguage: validated.sourceLanguage,
          evaluationInputType: 'none',
          isTranslatedInput: false,
          englishTranslationUsed: false,
          originalTranscriptPreserved: true,
          evaluable: false,
        },
      });
      return;
    }

    // Case A (English unchanged) vs Case B (Non-English evaluated via English translation)
    const isTranslatedInput = isNonEnglish && Boolean(validated.englishTranslation);
    const evaluationTranscript = isTranslatedInput
      ? validated.englishTranslation
      : validated.transcript;

    const result = await analyzeTranscriptWithSarvam({
      category: validated.category,
      question: validated.question,
      transcript: evaluationTranscript,
      sourceLanguage: validated.sourceLanguage || 'en-IN',
      isTranslatedInput,
    });

    if (sessionId) {
      await saveReportForSession({
        sessionId,
        userId: req.user.id,
        analysis: result.analysis,
        provider: result.provider,
        model: result.model,
      });
    }

    // Extract filler words from English verbatim transcript only (never from machine-translated text)
    const fillerAnalysis = isTranslatedInput
      ? extractFillerWords('')
      : extractFillerWords(validated.transcript);

    res.status(200).json({
      success: true,
      provider: result.provider,
      model: result.model,
      analysis: result.analysis,
      fillerWords: fillerAnalysis.fillers,
      fillerAnalysis,
      evaluationMetadata: {
        sourceLanguage: validated.sourceLanguage || 'en-IN',
        evaluationInputType: isTranslatedInput
          ? 'english_translation'
          : 'original_transcript',
        isTranslatedInput,
        englishTranslationUsed: isTranslatedInput,
        originalTranscriptPreserved: true,
        evaluable: true,
      },
    });
  } catch (err) {
    if (sessionValidated && sessionId) {
      await markSessionAnalysisFailed(sessionId, req.user.id);
    }
    next(err);
  }
};
