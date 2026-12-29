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

export const generateQuestionsWithGlm = async ({
  category,
  difficulty,
  domain,
  count,
  jobDescription,
  useResume,
}) => {
  const response = await fetch(API_ENDPOINTS.questions.generate, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      category,
      difficulty,
      domain,
      count,
      jobDescription,
      useResume,
    }),
  });

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      // Non-JSON response
    }
    const err = new Error(
      payload?.message || 'Could not generate interview questions.'
    );
    err.status = response.status;
    err.errorCode = payload?.errorCode || null;
    throw err;
  }

  return response.json();
};
