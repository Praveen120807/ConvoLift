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

export const fetchSkillMatch = async (resumeId) => {
  const response = await fetch(API_ENDPOINTS.embeddings.byResume(resumeId), {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not load saved skills match.');
  }
  const data = await response.json();
  return data.skillMatch || null;
};

export const runSkillMatch = async ({
  resumeId,
  jobDescription,
  questions = [],
}) => {
  const response = await fetch(API_ENDPOINTS.embeddings.match, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ resumeId, jobDescription, questions }),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not run semantic skills matching.'
    );
  }
  const data = await response.json();
  return data.skillMatch;
};
