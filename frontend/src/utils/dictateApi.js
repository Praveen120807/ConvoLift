import { API_ENDPOINTS } from '../config/api';

const TOKEN_STORAGE_KEY = 'convolift_auth_token';

const getAuthHeaders = (extra = {}) => {
  const token =
    typeof window !== 'undefined'
      ? window.sessionStorage.getItem(TOKEN_STORAGE_KEY)
      : null;

  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};

const parseJsonError = async (response, fallback) => {
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response
  }
  const err = new Error(payload?.message || fallback);
  err.status = response.status;
  err.errorCode = payload?.errorCode || null;
  return err;
};

export const fetchDictateRefinement = async (sessionId) => {
  const response = await fetch(API_ENDPOINTS.dictate.bySession(sessionId), {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not load refined transcript data.'
    );
  }
  const data = await response.json();
  return data.refinement || null;
};

export const refineTranscriptWithDictate = async ({
  audioBlob,
  fileName = 'recording.webm',
  sessionId = null,
  languageCode = 'en-IN',
}) => {
  const formData = new FormData();
  formData.append('audio', audioBlob, fileName);
  if (sessionId) {
    formData.append('sessionId', sessionId);
  }
  if (languageCode) {
    formData.append('languageCode', languageCode);
  }

  const response = await fetch(API_ENDPOINTS.dictate.refine, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not refine transcript with Sarvam Dictate.'
    );
  }
  const data = await response.json();
  return data.refinement;
};
