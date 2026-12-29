import {
  isSupportedAudioMimeType,
  normalizeMimeType,
  sanitizeFilename,
} from '../utils/audio.util.js';
import { transcribeWithSarvam } from '../services/sarvam.service.js';
import { translateWithSarvamFormal } from '../services/sarvamFormalTranslate.service.js';
import {
  synthesizeSpeechWithBulbul,
  validateSpeakInput,
} from '../services/sarvamTts.service.js';
import {
  getSessionById,
  saveTranscriptionForSession,
} from '../services/session.service.js';
import { createHttpError } from '../utils/validation.util.js';

export const uploadAudio = (req, res, next) => {
  const file = req.file;

  if (!file) {
    next(
      createHttpError(
        400,
        'MISSING_AUDIO_FILE',
        'No audio file provided. Attach a recording in the "audio" field.'
      )
    );
    return;
  }

  if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
    next(createHttpError(400, 'EMPTY_AUDIO_FILE', 'The uploaded audio file is empty.'));
    return;
  }

  const mimeType = normalizeMimeType(file.mimetype);
  if (!isSupportedAudioMimeType(mimeType)) {
    next(
      createHttpError(
        415,
        'UNSUPPORTED_AUDIO_FORMAT',
        `Unsupported audio format (${mimeType || 'unknown'}).`
      )
    );
    return;
  }

  const safeName = sanitizeFilename(file.originalname, mimeType);
  const fileSize = file.size;

  // Release buffer reference explicitly after reading metadata
  file.buffer = null;

  res.status(200).json({
    success: true,
    message: 'Audio received successfully',
    file: {
      originalName: safeName,
      mimeType,
      size: fileSize,
    },
  });
};

export const transcribeAudio = async (req, res, next) => {
  const file = req.file;
  const rawSessionId = req.body?.sessionId;
  const sessionId =
    typeof rawSessionId === 'string' && rawSessionId.trim().length > 0
      ? rawSessionId.trim()
      : null;

  try {
    if (!file) {
      throw createHttpError(
        400,
        'MISSING_AUDIO_FILE',
        'No audio file provided. Attach a recording in the "audio" field.'
      );
    }

    if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_AUDIO_FILE',
        'The uploaded audio file is empty.'
      );
    }

    // Validate session exists and belongs to authenticated user BEFORE spending Sarvam credits
    if (sessionId) {
      await getSessionById(sessionId, req.user.id);
    }

    const requestedLanguage =
      typeof req.body?.languageCode === 'string' && req.body.languageCode.trim().length > 0
        ? req.body.languageCode.trim()
        : null;

    const result = await transcribeWithSarvam(file, {
      languageCode: requestedLanguage,
    });

    // Always persist the original verbatim transcript permanently.
    if (sessionId) {
      await saveTranscriptionForSession({
        sessionId,
        userId: req.user.id,
        transcript: result.transcript,
        languageCode: result.languageCode,
        requestId: result.requestId,
        provider: result.provider,
        audioMime: normalizeMimeType(file.mimetype) || null,
        audioSize: file.size,
      });
    }

    // Optional English-normalized translation for non-English answers.
    // Never overwrites the original transcript; failures degrade gracefully.
    let englishTranslation = null;
    let translationProvider = null;
    let translationError = null;
    const effectiveLang = result.languageCode;
    const needsEnglishTranslation =
      Boolean(effectiveLang) &&
      effectiveLang !== 'en-IN' &&
      effectiveLang !== 'unknown' &&
      result.transcript.trim().length > 0;

    if (needsEnglishTranslation) {
      try {
        const translated = await translateWithSarvamFormal({
          text: result.transcript,
          sourceLanguage: effectiveLang,
          targetLanguage: 'en-IN',
        });
        englishTranslation = translated.translatedText;
        translationProvider = translated.provider;
      } catch (translationErr) {
        translationError = {
          errorCode: translationErr?.errorCode || 'TRANSLATION_FAILED',
          statusCode: Number.isInteger(translationErr?.statusCode)
            ? translationErr.statusCode
            : 502,
          message:
            translationErr?.message ||
            'Could not translate this transcript to English. Your original transcript has been preserved.',
        };
      }
    }

    res.status(200).json({
      success: true,
      message: 'Audio transcribed successfully',
      transcript: result.transcript,
      provider: result.provider,
      languageCode: result.languageCode,
      requestedLanguageCode: result.requestedLanguageCode,
      detectedLanguageMode: result.detectedLanguageMode,
      requestId: result.requestId,
      englishTranslation,
      translationSourceLanguage: needsEnglishTranslation ? effectiveLang : null,
      translationTargetLanguage: needsEnglishTranslation ? 'en-IN' : null,
      translationProvider,
      translationError,
      isTranslationForEvaluation: Boolean(englishTranslation),
    });
  } catch (err) {
    next(err);
  } finally {
    if (file) {
      file.buffer = null;
    }
  }
};

export const speakText = async (req, res, next) => {
  try {
    const validated = validateSpeakInput(req.body);
    const result = await synthesizeSpeechWithBulbul(validated);

    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Length', result.audioBuffer.length);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(result.audioBuffer);
  } catch (err) {
    next(err);
  }
};
