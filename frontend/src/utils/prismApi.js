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

export const fetchPrismDecision = async (sessionId) => {
  const response = await fetch(API_ENDPOINTS.prism.bySession(sessionId), {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not load Answer Intelligence results.'
    );
  }
  const data = await response.json();
  return data.decision || null;
};

export const evaluateWithPrism = async ({
  sessionId = null,
  category,
  question,
  transcript,
}) => {
  const response = await fetch(API_ENDPOINTS.prism.evaluate, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      sessionId,
      category,
      question,
      transcript,
    }),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not run Sarvam Prism Answer Intelligence.'
    );
  }
  const data = await response.json();
  return data.decision;
};
