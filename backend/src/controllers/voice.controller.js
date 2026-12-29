import { createHttpError } from '../utils/validation.util.js';
import {
  createClonedVoiceWithSarvam,
  deleteClonedVoiceWithSarvam,
  generateClonedSpeechWithSarvam,
} from '../services/sarvamVoiceClone.service.js';
import {
  deleteVoiceRecordForUser,
  getCurrentVoiceForUser,
  getRawVoiceForUser,
  saveClonedVoiceForUser,
} from '../services/voice.service.js';

export const getCurrentVoice = async (req, res, next) => {
  try {
    const voice = await getCurrentVoiceForUser(req.user.id);
    res.status(200).json({
      success: true,
      voice,
    });
  } catch (err) {
    next(err);
  }
};

export const createVoice = async (req, res, next) => {
  try {
    const rawConsent = req.body?.consent;
    const hasConsent = rawConsent === true || rawConsent === 'true';
    if (!hasConsent) {
      throw createHttpError(
        400,
        'CONSENT_REQUIRED',
        'Explicit consent confirming voice ownership or permission is required before cloning.'
      );
    }

    const file = req.file;
    if (!file) {
      throw createHttpError(
        400,
        'MISSING_AUDIO_FILE',
        'A reference audio recording is required under the "audio" field.'
      );
    }

    if (!file.buffer || file.size === 0 || file.buffer.length === 0) {
      throw createHttpError(
        400,
        'EMPTY_AUDIO_FILE',
        'The uploaded reference audio file is empty.'
      );
    }

    const existing = await getRawVoiceForUser(req.user.id);

    const created = await createClonedVoiceWithSarvam({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      name: req.body?.name,
      language: req.body?.language || 'en-IN',
    });

    const voice = await saveClonedVoiceForUser({
      userId: req.user.id,
      sarvamVoiceId: created.voiceId,
      name: created.name,
      language: created.language,
      consentConfirmed: true,
    });

    // Clean up replaced upstream voice slot best-effort
    if (existing?.sarvamVoiceId && existing.sarvamVoiceId !== created.voiceId) {
      deleteClonedVoiceWithSarvam(existing.sarvamVoiceId).catch(() => {});
    }

    res.status(201).json({
      success: true,
      voice,
    });
  } catch (err) {
    next(err);
  }
};

export const speakWithClonedVoice = async (req, res, next) => {
  try {
    const existing = await getRawVoiceForUser(req.user.id);
    if (!existing?.sarvamVoiceId) {
      throw createHttpError(
        404,
        'VOICE_NOT_FOUND',
        'No cloned voice found for your account. Create one first or use standard Bulbul playback.'
      );
    }

    const { audioBuffer, contentType } = await generateClonedSpeechWithSarvam({
      voiceId: existing.sarvamVoiceId,
      text: req.body?.text,
      languageCode: req.body?.language || existing.language || 'en-IN',
    });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(audioBuffer);
  } catch (err) {
    next(err);
  }
};

export const deleteCurrentVoice = async (req, res, next) => {
  try {
    const existing = await getRawVoiceForUser(req.user.id);
    if (!existing) {
      throw createHttpError(404, 'VOICE_NOT_FOUND', 'No cloned voice found to delete.');
    }

    await deleteClonedVoiceWithSarvam(existing.sarvamVoiceId);
    await deleteVoiceRecordForUser(req.user.id);

    res.status(200).json({
      success: true,
      deleted: true,
    });
  } catch (err) {
    next(err);
  }
};
