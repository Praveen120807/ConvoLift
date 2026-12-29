import { API_ENDPOINTS } from '../config/api';
import { validateSpeakableText } from './speechText';

const TOKEN_STORAGE_KEY = 'convolift_auth_token';

const getAuthHeaders = (extra = {}) => {
  const token =
    typeof window !== 'undefined'
      ? window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
      : null;

  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

const CHECK_GUIDANCE = {
  duration: 'Recording must contain at least 5 seconds of audio.',
  vocal_duration: 'Record at least 4 seconds of actual speech.',
  volume: 'Recording is silent or too quiet. Move closer to the microphone.',
  decode: 'Audio file could not be decoded. Try uploading WAV or MP3.',
  clipping: 'Recording contains excessive audio distortion. Lower microphone input.',
  snr: 'Background noise is too high. Record in a quieter environment.',
  multiple_speakers: 'Record using only one speaker.',
};

export const formatVoiceErrorGuidance = (err) => {
  if (!err) return [];
  const reasons = Array.isArray(err.failureReasons) ? err.failureReasons : [];
  if (reasons.length > 0) return reasons;
  const checks = Array.isArray(err.failedChecks) ? err.failedChecks : [];
  return checks
    .map((key) => CHECK_GUIDANCE[String(key).toLowerCase()])
    .filter(Boolean);
};

const parseJsonError = async (response, fallback) => {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response
  }
  const detail =
    payload?.error && typeof payload.error === 'object' ? payload.error : null;
  const err = new Error(detail?.message || payload?.message || fallback);
  err.status = response.status;
  err.errorCode = detail?.code || payload?.errorCode || null;
  err.failureReasons = Array.isArray(detail?.failureReasons)
    ? detail.failureReasons
    : [];
  err.failedChecks = Array.isArray(detail?.failedChecks)
    ? detail.failedChecks
    : [];
  err.requestId = detail?.requestId || null;
  err.attemptId = detail?.attemptId || null;
  err.guidance = formatVoiceErrorGuidance(err);
  return err;
};

export const fetchCurrentVoice = async () => {
  const response = await fetch(API_ENDPOINTS.voices.current, {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not load voice settings.');
  }
  const data = await response.json();
  return data.voice || null;
};

const resolveAudioExtension = (rawMimeType) => {
  const mime = String(rawMimeType || '').split(';')[0].trim().toLowerCase();
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return 'wav';
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') return 'mp3';
  if (mime === 'audio/mp4' || mime === 'audio/x-m4a') return 'm4a';
  if (mime === 'audio/ogg') return 'ogg';
  if (mime === 'audio/aac') return 'aac';
  return 'webm';
};

export const createClonedVoice = async ({
  audioBlob,
  mimeType = 'audio/webm',
  name,
  language = 'en-IN',
  consent,
}) => {
  const ext = resolveAudioExtension(audioBlob?.type || mimeType);

  const formData = new FormData();
  formData.append('audio', audioBlob, `reference.${ext}`);
  formData.append('name', name || 'My ConvoLift Voice');
  formData.append('language', language);
  formData.append('consent', String(Boolean(consent)));

  const response = await fetch(API_ENDPOINTS.voices.create, {
    method: 'POST',
    headers: getAuthHeaders({ Accept: 'application/json' }),
    body: formData,
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not create cloned voice.');
  }
  const data = await response.json();
  return data.voice;
};

export const speakWithClonedVoice = async ({ text, language = 'en-IN' }) => {
  const check = validateSpeakableText(text, { maxLength: 1000 });
  if (!check.valid) {
    throw new Error(check.reason || 'No speakable text available.');
  }

  const response = await fetch(API_ENDPOINTS.voices.speak, {
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      Accept: 'audio/wav, application/json',
    }),
    body: JSON.stringify({ text: check.text, language }),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not synthesize speech with your cloned voice.'
    );
  }
  return response.blob();
};

export const deleteClonedVoice = async () => {
  const response = await fetch(API_ENDPOINTS.voices.current, {
    method: 'DELETE',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not delete cloned voice.');
  }
  return response.json();
};
