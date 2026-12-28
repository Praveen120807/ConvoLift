import { API_BASE_URL, API_ENDPOINTS } from '../config/api';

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
    response = await fetch(API_ENDPOINTS.transcribeAudio, {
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

export async function synthesizeSpeechAudio({ text, language = 'en-IN' }) {
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new Error('No text available to convert to speech.');
  }

  let response;
  try {
    response = await fetch(API_ENDPOINTS.speakAudio, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/wav, application/json',
      },
      body: JSON.stringify({ text: text.trim(), language }),
    });
  } catch {
    throw new Error(
      `Could not reach the backend server at ${API_BASE_URL}. Make sure it is running and try again.`
    );
  }

  if (!response.ok) {
    let errorMessage = `Speech generation failed (HTTP ${response.status}).`;
    try {
      const payload = await response.json();
      if (payload?.message) {
        errorMessage = payload.message;
      }
    } catch {
      // Fallback to status message
    }
    throw new Error(errorMessage);
  }

  const audioBlob = await response.blob();
  if (!audioBlob || audioBlob.size === 0) {
    throw new Error('Received empty audio from the server.');
  }

  return audioBlob;
}

export async function analyzeInterviewAnswer({
  category,
  question,
  transcript,
}) {
  if (!question || !question.trim()) {
    throw new Error('An interview question is required for analysis.');
  }
  if (!transcript || !transcript.trim()) {
    throw new Error('A non-empty transcript is required for analysis.');
  }

  let response;
  try {
    response = await fetch(API_ENDPOINTS.analyzeAnswer, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        ...(category ? { category: category.trim() } : {}),
        question: question.trim(),
        transcript: transcript.trim(),
      }),
    });
  } catch {
    throw new Error(
      `Could not reach the analysis service at ${API_BASE_URL}.`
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
        `Analysis failed (HTTP ${response.status}). Please retry.`
    );
  }

  if (!payload || !payload.analysis || typeof payload.analysis !== 'object') {
    throw new Error('The backend returned an unexpected analysis response.');
  }

  return {
    analysis: payload.analysis,
    provider: payload.provider || 'Sarvam 105B',
    model: payload.model || 'sarvam-105b',
  };
}

export async function translateFeedbackText({ text, targetLanguage }) {
  if (!text || !text.trim()) {
    return '';
  }

  if (targetLanguage === 'en-IN') {
    return text;
  }

  let response;
  try {
    response = await fetch(API_ENDPOINTS.translateFeedback, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        text: text.trim(),
        targetLanguage,
      }),
    });
  } catch {
    throw new Error(
      `Could not reach the translation service at ${API_BASE_URL}.`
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
        `Translation failed (HTTP ${response.status}).`
    );
  }

  if (!payload || typeof payload.translatedText !== 'string') {
    throw new Error('The backend returned an unexpected translation response.');
  }

  return payload.translatedText;
}

const BATCH_SEPARATOR = '\n|||\n';
const SAFE_BATCH_LIMIT = 950; // Stay safely under Mayura's 1,000-char limit

/**
 * Batches multiple English feedback strings into minimal Mayura API calls
 * (respecting the 1,000-character limit) to drastically reduce latency
 * and avoid triggering the per-minute rate limit.
 */
export async function translateFeedbackBatch({ texts, targetLanguage }) {
  const unique = Array.from(
    new Set(
      (texts || [])
        .map((t) => (typeof t === 'string' ? t.trim() : ''))
        .filter(Boolean)
    )
  );

  if (unique.length === 0) return {};
  if (targetLanguage === 'en-IN') {
    return Object.fromEntries(unique.map((t) => [t, t]));
  }

  // Group into chunks <= SAFE_BATCH_LIMIT chars
  const chunks = [];
  let current = [];
  let currentLen = 0;

  for (const text of unique) {
    const addition = current.length === 0 ? text.length : BATCH_SEPARATOR.length + text.length;
    if (current.length > 0 && currentLen + addition > SAFE_BATCH_LIMIT) {
      chunks.push(current);
      current = [text];
      currentLen = text.length;
    } else {
      current.push(text);
      currentLen += addition;
    }
  }
  if (current.length > 0) chunks.push(current);

  const result = {};

  for (const chunk of chunks) {
    if (chunk.length === 1) {
      result[chunk[0]] = await translateFeedbackText({
        text: chunk[0],
        targetLanguage,
      });
      continue;
    }

    const joined = chunk.join(BATCH_SEPARATOR);
    const translatedJoined = await translateFeedbackText({
      text: joined,
      targetLanguage,
    });

    const parts = translatedJoined.split(/\s*\|\|\|\s*/);
    if (parts.length === chunk.length) {
      chunk.forEach((orig, idx) => {
        result[orig] = parts[idx].trim();
      });
    } else {
      // Safe fallback if model altered delimiter count
      const individual = await Promise.all(
        chunk.map(async (text) => [
          text,
          await translateFeedbackText({ text, targetLanguage }),
        ])
      );
      for (const [orig, tr] of individual) {
        result[orig] = tr;
      }
    }
  }

  return result;
}
