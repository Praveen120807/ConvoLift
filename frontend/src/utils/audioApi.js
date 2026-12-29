import { API_BASE_URL, API_ENDPOINTS } from '../config/api';
import { validateSpeakableText } from './speechText';

const TOKEN_STORAGE_KEY = 'convolift_auth_token';
export const UNAUTHORIZED_EVENT = 'convolift:unauthorized';

export const getStoredToken = () => {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || null;
  } catch {
    return null;
  }
};

export const setStoredToken = (token) => {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode errors
  }
};

export const clearStoredToken = () => {
  setStoredToken(null);
};

const notifyUnauthorized = () => {
  clearStoredToken();
  window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
};

const authFetch = async (url, options = {}, { skipAuthRedirect = false } = {}) => {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Never set Content-Type manually when sending FormData
  if (options.body instanceof FormData) {
    headers.delete('Content-Type');
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      `Could not reach the backend server at ${API_BASE_URL}. Please try again.`
    );
  }

  if (response.status === 401 && !skipAuthRedirect) {
    notifyUnauthorized();
  }

  return response;
};

const parseJsonSafe = async (response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

// ==========================================
// Authentication API
// ==========================================

export async function registerUser({ name, email, password }) {
  let response;
  try {
    response = await fetch(API_ENDPOINTS.auth.register, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ name, email, password }),
    });
  } catch {
    throw new Error(
      `Could not reach the backend server at ${API_BASE_URL}. Please try again.`
    );
  }

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(
      payload?.message || `Registration failed (HTTP ${response.status}).`
    );
  }

  if (!payload?.token || !payload?.user) {
    throw new Error('Unexpected registration response from the server.');
  }

  return { token: payload.token, user: payload.user };
}

export async function loginUser({ email, password }) {
  let response;
  try {
    response = await fetch(API_ENDPOINTS.auth.login, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new Error(
      `Could not reach the backend server at ${API_BASE_URL}. Please try again.`
    );
  }

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(
      payload?.message || `Login failed (HTTP ${response.status}).`
    );
  }

  if (!payload?.token || !payload?.user) {
    throw new Error('Unexpected login response from the server.');
  }

  return { token: payload.token, user: payload.user };
}

export async function fetchCurrentUser() {
  const response = await authFetch(
    API_ENDPOINTS.auth.me,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    },
    { skipAuthRedirect: true }
  );

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    const err = new Error(
      payload?.message || `Session check failed (HTTP ${response.status}).`
    );
    err.status = response.status;
    throw err;
  }

  if (!payload?.user) {
    throw new Error('Unexpected user profile response.');
  }

  return payload.user;
}

// ==========================================
// Sessions & Reports API
// ==========================================

export async function createInterviewSession({ question, category }) {
  if (!question || typeof question !== 'string' || !question.trim()) {
    throw new Error('An interview question is required to create a session.');
  }
  if (!category || typeof category !== 'string' || !category.trim()) {
    throw new Error('An interview category is required to create a session.');
  }

  const response = await authFetch(API_ENDPOINTS.sessions, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      question: question.trim(),
      category: category.trim(),
    }),
  });

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(
      payload?.message ||
        `Could not create interview session (HTTP ${response.status}).`
    );
  }

  const session = payload?.session;
  if (!session || typeof session.id !== 'string' || session.id.trim().length === 0) {
    throw new Error('The backend returned an unexpected session response.');
  }

  return session;
}

export async function fetchUserSessions() {
  const response = await authFetch(API_ENDPOINTS.sessions, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(
      payload?.message || `Could not load sessions (HTTP ${response.status}).`
    );
  }

  return Array.isArray(payload?.sessions) ? payload.sessions : [];
}

export async function fetchReportBySessionId(sessionId) {
  const response = await authFetch(API_ENDPOINTS.reports(sessionId), {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    const err = new Error(
      payload?.message || `Could not load report (HTTP ${response.status}).`
    );
    err.status = response.status;
    throw err;
  }

  return payload?.report || null;
}

// ==========================================
// Sarvam AI Endpoints
// ==========================================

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

export async function transcribeAudioRecording({
  audioBlob,
  mimeType,
  sessionId = null,
  languageCode = 'auto',
}) {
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
  if (sessionId) {
    formData.append('sessionId', sessionId);
  }
  if (languageCode && languageCode !== 'auto') {
    formData.append('languageCode', languageCode);
  }

  const response = await authFetch(API_ENDPOINTS.transcribeAudio, {
    method: 'POST',
    body: formData,
  });

  const payload = await parseJsonSafe(response);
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
    requestedLanguageCode: payload.requestedLanguageCode || null,
    detectedLanguageMode: payload.detectedLanguageMode || 'auto',
    requestId: payload.requestId || null,
    englishTranslation: payload.englishTranslation || null,
    translationSourceLanguage: payload.translationSourceLanguage || null,
    translationTargetLanguage: payload.translationTargetLanguage || null,
    translationProvider: payload.translationProvider || null,
    translationError: payload.translationError || null,
    isTranslationForEvaluation: Boolean(payload.isTranslationForEvaluation),
  };
}

export async function synthesizeSpeechAudio({ text, language = 'en-IN' }) {
  const check = validateSpeakableText(text, { maxLength: 2500 });
  if (!check.valid) {
    throw new Error(check.reason || 'No speakable text available.');
  }

  const response = await authFetch(API_ENDPOINTS.speakAudio, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'audio/wav, application/json',
    },
    body: JSON.stringify({ text: check.text, language }),
  });

  if (!response.ok) {
    const payload = await parseJsonSafe(response);
    throw new Error(
      payload?.message || `Speech generation failed (HTTP ${response.status}).`
    );
  }

  const audioBlob = await response.blob();
  if (!audioBlob || audioBlob.size === 0) {
    throw new Error('Received empty audio from the server.');
  }

  return audioBlob;
}

export async function analyzeInterviewAnswer({
  sessionId = null,
  category,
  question,
  transcript,
  sourceLanguage = null,
  englishTranslation = null,
}) {
  if (!question || !question.trim()) {
    throw new Error('An interview question is required for analysis.');
  }
  if (!transcript || !transcript.trim()) {
    throw new Error('A non-empty transcript is required for analysis.');
  }

  const response = await authFetch(API_ENDPOINTS.analyzeAnswer, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      ...(sessionId ? { sessionId } : {}),
      ...(category ? { category: category.trim() } : {}),
      ...(sourceLanguage ? { sourceLanguage: sourceLanguage.trim() } : {}),
      ...(englishTranslation ? { englishTranslation: englishTranslation.trim() } : {}),
      question: question.trim(),
      transcript: transcript.trim(),
    }),
  });

  const payload = await parseJsonSafe(response);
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

export async function translateFeedbackText({
  text,
  targetLanguage,
  reportId = null,
}) {
  if (!text || !text.trim()) {
    return '';
  }

  if (targetLanguage === 'en-IN') {
    return text;
  }

  const response = await authFetch(API_ENDPOINTS.translateFeedback, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      text: text.trim(),
      targetLanguage,
      ...(reportId ? { reportId } : {}),
    }),
  });

  const payload = await parseJsonSafe(response);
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
const SAFE_BATCH_LIMIT = 950;

export async function translateFeedbackBatch({
  texts,
  targetLanguage,
  reportId = null,
}) {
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
        reportId,
      });
      continue;
    }

    const joined = chunk.join(BATCH_SEPARATOR);
    const translatedJoined = await translateFeedbackText({
      text: joined,
      targetLanguage,
      reportId,
    });

    const parts = translatedJoined.split(/\s*\|\|\|\s*/);
    if (parts.length === chunk.length) {
      chunk.forEach((orig, idx) => {
        result[orig] = parts[idx].trim();
      });
    } else {
      const individual = await Promise.all(
        chunk.map(async (text) => [
          text,
          await translateFeedbackText({ text, targetLanguage, reportId }),
        ])
      );
      for (const [orig, tr] of individual) {
        result[orig] = tr;
      }
    }
  }

  return result;
}
