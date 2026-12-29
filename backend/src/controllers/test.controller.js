import { createHttpError } from '../utils/validation.util.js';
import { transcribeWithSarvam } from '../services/sarvam.service.js';
import {
  evaluateTestAssessmentWithSarvam,
  generateNextTurnWithSarvam,
  generateOpeningTurnWithSarvam,
} from '../services/sarvamTest.service.js';
import {
  createTestAssessment,
  finalizeTestAssessment,
  getOwnedTestAssessment,
  listTestAssessmentsForUser,
  recordAnswerAndNextTurn,
  saveOpeningTurnForAssessment,
  validateCreateTestInput,
} from '../services/testAssessment.service.js';

export const createTest = async (req, res, next) => {
  try {
    const config = validateCreateTestInput(req.body);
    const assessment = await createTestAssessment({
      userId: req.user.id,
      config,
    });
    res.status(201).json({
      success: true,
      assessment,
    });
  } catch (err) {
    next(err);
  }
};

export const listTests = async (req, res, next) => {
  try {
    const result = await listTestAssessmentsForUser(req.user.id);
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

export const getTest = async (req, res, next) => {
  try {
    const assessment = await getOwnedTestAssessment(
      req.params.assessmentId,
      req.user.id
    );
    res.status(200).json({
      success: true,
      assessment,
    });
  } catch (err) {
    next(err);
  }
};

export const startTest = async (req, res, next) => {
  try {
    const assessment = await getOwnedTestAssessment(
      req.params.assessmentId,
      req.user.id
    );

    if (assessment.status === 'COMPLETED') {
      throw createHttpError(
        409,
        'ASSESSMENT_ALREADY_COMPLETED',
        'This interview assessment is already completed.'
      );
    }

    if (assessment.turns.length > 0) {
      const first = assessment.turns[0];
      res.status(200).json({
        success: true,
        turn: first,
        spokenPrompt: first.interviewerQuestion,
      });
      return;
    }

    const opening = await generateOpeningTurnWithSarvam({
      language: assessment.language,
      proficiency: assessment.proficiency,
      category: assessment.category,
      personality: assessment.personality,
      durationMinutes: assessment.durationMinutes,
    });

    const turn = await saveOpeningTurnForAssessment({
      assessmentId: assessment.id,
      userId: req.user.id,
      question: opening.question,
    });

    res.status(200).json({
      success: true,
      turn,
      introduction: opening.introduction,
      spokenPrompt: opening.spokenPrompt,
    });
  } catch (err) {
    next(err);
  }
};

export const submitTestAnswer = async (req, res, next) => {
  const file = req.file;

  try {
    const assessment = await getOwnedTestAssessment(
      req.params.assessmentId,
      req.user.id
    );

    if (assessment.status === 'COMPLETED') {
      throw createHttpError(
        409,
        'ASSESSMENT_ALREADY_COMPLETED',
        'This interview assessment has already concluded.'
      );
    }

    if (!file || !file.buffer || file.size === 0 || file.buffer.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_AUDIO_FILE',
        'No spoken audio was captured for this response.'
      );
    }

    const turnIndex = Number(req.body?.turnIndex);
    if (!Number.isInteger(turnIndex) || turnIndex < 1) {
      throw createHttpError(
        400,
        'INVALID_TURN_INDEX',
        'A valid positive integer turnIndex is required.'
      );
    }

    const elapsedSeconds = Number(req.body?.elapsedSeconds) || 0;
    const totalSeconds = assessment.durationMinutes * 60;
    const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
    const forceConclude =
      req.body?.forceConclude === true ||
      req.body?.forceConclude === 'true' ||
      remainingSeconds <= 45;

    let speechMetrics = null;
    if (typeof req.body?.speechMetrics === 'string' && req.body.speechMetrics.trim()) {
      try {
        const parsed = JSON.parse(req.body.speechMetrics);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          speechMetrics = parsed;
        }
      } catch {
        // Ignore malformed optional metrics
      }
    }

    const stt = await transcribeWithSarvam(file, {
      languageCode: assessment.language,
    });

    const words = stt.transcript.trim() ? stt.transcript.trim().split(/\s+/).length : 0;
    const activeSec = Number(speechMetrics?.activeSpeechSeconds) || Number(req.body?.audioDurationSeconds) || 0;
    if (speechMetrics && activeSec > 0 && words > 0) {
      speechMetrics.wpm = Math.round((words / activeSec) * 60);
    }

    const updatedTurns = assessment.turns.map((t) =>
      t.turnIndex === turnIndex
        ? { ...t, candidateTranscript: stt.transcript }
        : t
    );

    const nextAi = await generateNextTurnWithSarvam({
      assessment,
      turns: updatedTurns,
      remainingSeconds,
      forceConclude,
    });

    const saved = await recordAnswerAndNextTurn({
      assessmentId: assessment.id,
      userId: req.user.id,
      turnIndex,
      candidateTranscript: stt.transcript,
      detectedLanguage: stt.languageCode || assessment.language,
      audioDurationSeconds: Number(req.body?.audioDurationSeconds) || null,
      speechMetrics,
      elapsedSeconds,
      nextQuestion: nextAi.action === 'ASK_NEXT' ? nextAi.question : null,
      closingStatement:
        nextAi.action === 'CONCLUDE' ? nextAi.closingStatement : null,
    });

    res.status(200).json({
      success: true,
      transcript: stt.transcript,
      detectedLanguage: stt.languageCode || assessment.language,
      action: nextAi.action,
      nextTurn: saved.nextTurn,
      spokenPrompt:
        nextAi.action === 'ASK_NEXT'
          ? nextAi.spokenPrompt
          : nextAi.closingStatement,
      closingStatement:
        nextAi.action === 'CONCLUDE' ? nextAi.closingStatement : null,
    });
  } catch (err) {
    next(err);
  } finally {
    if (file) {
      file.buffer = null;
    }
  }
};

export const completeTest = async (req, res, next) => {
  try {
    const assessment = await getOwnedTestAssessment(
      req.params.assessmentId,
      req.user.id
    );

    if (assessment.status === 'COMPLETED') {
      res.status(200).json({
        success: true,
        assessment,
      });
      return;
    }

    const elapsedSeconds =
      Number(req.body?.elapsedSeconds) || assessment.elapsedSeconds || 0;

    const evaluation = await evaluateTestAssessmentWithSarvam({
      assessment,
      turns: assessment.turns,
    });

    const completed = await finalizeTestAssessment({
      assessmentId: assessment.id,
      userId: req.user.id,
      elapsedSeconds,
      evaluation,
    });

    res.status(200).json({
      success: true,
      assessment: completed,
    });
  } catch (err) {
    next(err);
  }
};
