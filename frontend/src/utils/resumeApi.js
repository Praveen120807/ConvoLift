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

export const fetchCurrentResume = async () => {
  const response = await fetch(API_ENDPOINTS.resumes.current, {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not load your saved resume.');
  }
  const data = await response.json();
  return data.resume || null;
};

export const uploadResumePdf = async (file) => {
  const formData = new FormData();
  formData.append('resume', file, file.name || 'resume.pdf');

  const response = await fetch(API_ENDPOINTS.resumes.upload, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not upload your PDF resume.');
  }
  return response.json();
};

export const pollResumeStatus = async (resumeId) => {
  const response = await fetch(API_ENDPOINTS.resumes.status(resumeId), {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not check resume processing status.'
    );
  }
  return response.json();
};

export const generateResumeQuestions = async ({ resumeId, jobDescription }) => {
  const response = await fetch(API_ENDPOINTS.resumes.questions(resumeId), {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ jobDescription: jobDescription || '' }),
  });
  if (!response.ok) {
    throw await parseJsonError(
      response,
      'Could not generate personalized interview questions.'
    );
  }
  return response.json();
};

export const deleteResume = async (resumeId) => {
  const response = await fetch(API_ENDPOINTS.resumes.remove(resumeId), {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!response.ok) {
    throw await parseJsonError(response, 'Could not delete your resume.');
  }
  return response.json();
};
