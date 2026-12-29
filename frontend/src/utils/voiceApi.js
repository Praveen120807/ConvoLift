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
    // Non-JSON response
  }
  const err = new Error(payload?.message || fallback);
  err.status = response.status;
  err.errorCode = payload?.errorCode || null;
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

export const createClonedVoice = async ({
  audioBlob,
  mimeType = 'audio/webm',
  name,
  language = 'en-IN',
  consent,
}) => {
  const ext = mimeType.includes('wav')
    ? 'wav'
    : mimeType.includes('mp4')
      ? 'm4a'
      : mimeType.includes('ogg')
        ? 'ogg'
        : 'webm';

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
  const response = await fetch(API_ENDPOINTS.voices.speak, {
    method: 'POST',
    headers: getAuthHeaders({
      'Content-Type': 'application/json',
      Accept: 'audio/wav, application/json',
    }),
    body: JSON.stringify({ text, language }),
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
