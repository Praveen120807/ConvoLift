import { createHttpError } from '../utils/validation.util.js';
import { dictateAudioWithSarvam } from '../services/sarvamDictate.service.js';
import {
  getRefinementForSession,
  saveRefinementForSession,
} from '../services/dictate.service.js';

export const refineTranscript = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) {
      throw createHttpError(
        400,
        'MISSING_AUDIO_FILE',
        'An audio file is required under the "audio" field.'
      );
    }

    if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_AUDIO_FILE',
        'The uploaded audio file is empty.'
      );
    }

    const sessionId =
      typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()
        ? req.body.sessionId.trim()
        : null;

    const languageCode =
      typeof req.body?.languageCode === 'string' && req.body.languageCode.trim()
        ? req.body.languageCode.trim()
        : 'en-IN';

    // Validate session ownership BEFORE spending Sarvam Dictate credits
    if (sessionId) {
      await getRefinementForSession({ sessionId, userId: req.user.id });
    }

    const result = await dictateAudioWithSarvam({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      languageCode,
    });

    const refinement = sessionId
      ? await saveRefinementForSession({
          sessionId,
          userId: req.user.id,
          refinement: result,
        })
      : {
          id: null,
          sessionId: null,
          ...result,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    res.status(200).json({
      success: true,
      refinement,
    });
  } catch (err) {
    next(err);
  }
};

export const getRefinement = async (req, res, next) => {
  try {
    const refinement = await getRefinementForSession({
      sessionId: req.params.sessionId,
      userId: req.user.id,
    });

    res.status(200).json({
      success: true,
      refinement,
    });
  } catch (err) {
    next(err);
  }
};
