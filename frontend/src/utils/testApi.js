import { API_ENDPOINTS } from '../config/api';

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

const parseJsonError = async (response, fallback) => {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // non-JSON
  }
  const err = new Error(payload?.message || fallback);
  err.status = response.status;
  err.errorCode = payload?.errorCode || null;
  return err;
};

export const listTestAssessments = async () => {
  const res = await fetch(API_ENDPOINTS.testAssessments.list, {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not load Test assessments.');
  return res.json();
};

export const fetchTestAnalytics = async () => {
  const res = await fetch(API_ENDPOINTS.testAssessments.analytics, {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not load Test analytics.');
  const data = await res.json();
  return data.analytics;
};

export const fetchCommunicationIntelligence = async (language = 'all') => {
  const res = await fetch(API_ENDPOINTS.testAssessments.intelligence(language), {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok)
    throw await parseJsonError(
      res,
      'Could not load Communication Intelligence.'
    );
  const data = await res.json();
  return data.intelligence;
};

export const fetchAchievementsAndStreaks = async () => {
  let tz = 'UTC';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    tz = 'UTC';
  }
  const res = await fetch(API_ENDPOINTS.testAssessments.achievements(tz), {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok)
    throw await parseJsonError(res, 'Could not load achievements and streaks.');
  const data = await res.json();
  return data.achievements;
};

export const getTestAssessment = async (id) => {
  const res = await fetch(API_ENDPOINTS.testAssessments.byId(id), {
    method: 'GET',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not load Test assessment.');
  const data = await res.json();
  return data.assessment;
};

export const createTestAssessment = async (config) => {
  const res = await fetch(API_ENDPOINTS.testAssessments.create, {
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify(config),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not create Test assessment.');
  const data = await res.json();
  return data.assessment;
};

export const startTestAssessment = async (id) => {
  const res = await fetch(API_ENDPOINTS.testAssessments.start(id), {
    method: 'POST',
    headers: getAuthHeaders({ Accept: 'application/json' }),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not start Test interview.');
  return res.json();
};

export const submitTestAnswerAudio = async ({
  assessmentId,
  audioBlob,
  mimeType = 'audio/webm',
  turnIndex,
  elapsedSeconds,
  audioDurationSeconds,
  speechMetrics,
  forceConclude = false,
}) => {
  const baseMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = baseMime.includes('mp4')
    ? 'mp4'
    : baseMime.includes('ogg')
      ? 'ogg'
      : baseMime.includes('wav')
        ? 'wav'
        : 'webm';

  const form = new FormData();
  form.append('audio', audioBlob, `test-turn-${turnIndex}.${ext}`);
  form.append('turnIndex', String(turnIndex));
  form.append('elapsedSeconds', String(Math.round(elapsedSeconds || 0)));
  form.append('audioDurationSeconds', String(Math.round(audioDurationSeconds || 0)));
  form.append('forceConclude', String(Boolean(forceConclude)));
  if (speechMetrics) {
    form.append('speechMetrics', JSON.stringify(speechMetrics));
  }

  const res = await fetch(API_ENDPOINTS.testAssessments.answer(assessmentId), {
    method: 'POST',
    headers: getAuthHeaders({ Accept: 'application/json' }),
    body: form,
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not process your answer.');
  return res.json();
};

export const completeTestAssessment = async ({ assessmentId, elapsedSeconds }) => {
  const res = await fetch(API_ENDPOINTS.testAssessments.complete(assessmentId), {
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify({ elapsedSeconds: Math.round(elapsedSeconds || 0) }),
  });
  if (!res.ok) throw await parseJsonError(res, 'Could not generate assessment report.');
  const data = await res.json();
  return data.assessment;
};
