import { validateAnalyzeInput } from '../services/sarvamAnalysis.service.js';
import { evaluateAnswerWithPrism } from '../services/sarvamPrism.service.js';
import {
  assertSessionOwnedForPrism,
  getPrismDecisionForSession,
  savePrismDecisionForSession,
} from '../services/prism.service.js';

export const evaluatePrism = async (req, res, next) => {
  try {
    const { category, question, transcript } = validateAnalyzeInput(req.body);
    const sessionId =
      typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()
        ? req.body.sessionId.trim()
        : null;

    // Verify ownership BEFORE calling Sarvam Prism
    if (sessionId) {
      await assertSessionOwnedForPrism({ sessionId, userId: req.user.id });
    }

    const decision = await evaluateAnswerWithPrism({
      category,
      question,
      transcript,
    });

    let persisted = null;
    if (sessionId) {
      persisted = await savePrismDecisionForSession({
        sessionId,
        userId: req.user.id,
        decision,
      });
    }

    res.status(200).json({
      success: true,
      decision: persisted || {
        id: null,
        reportId: null,
        ...decision,
        rawAnswers: undefined,
      },
      provider: 'Sarvam Prism',
    });
  } catch (err) {
    next(err);
  }
};

export const getPrismDecision = async (req, res, next) => {
  try {
    const decision = await getPrismDecisionForSession({
      sessionId: req.params.sessionId,
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      decision,
    });
  } catch (err) {
    next(err);
  }
};
