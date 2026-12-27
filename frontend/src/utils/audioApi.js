const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

const MIME_TO_EXTENSION = {
  'audio/webm': 'webm',
  'audio/wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
};

const normalizeMimeType = (rawMimeType) => {
  if (!rawMimeType) return '';
  return rawMimeType.split(';')[0].trim().toLowerCase();
};

export async function transcribeAudioRecording({ audioBlob, mimeType }) {
  if (!audioBlob || audioBlob.size === 0) {
    throw new Error(
      'Your recording is empty. Please record your answer again before submitting.'
    );
  }

  const normalizedMime = normalizeMimeType(audioBlob.type || mimeType);
  const extension = MIME_TO_EXTENSION[normalizedMime];

  if (!extension) {
    throw new Error(
      `Unsupported recording format (${normalizedMime || 'unknown'}). Please record in Chrome, Edge, Firefox, or Safari.`
    );
  }

  const formData = new FormData();
  formData.append('audio', audioBlob, `recording.${extension}`);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/audio/transcribe`, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      `Could not reach the backend server at ${API_BASE_URL}. Make sure the Express backend is running and try again.`
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      payload?.message ||
        `Transcription failed (HTTP ${response.status}). Please retry.`
    );
  }

  if (!payload || typeof payload.transcript !== 'string') {
    throw new Error(
      'The backend returned an unexpected transcription response. Please try again.'
    );
  }

  return {
    transcript: payload.transcript,
    provider: payload.provider || 'Sarvam Saaras v4',
    languageCode: payload.languageCode || null,
    requestId: payload.requestId || null,
  };
}
