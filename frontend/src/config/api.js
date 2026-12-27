const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export const API_ENDPOINTS = {
  health: `${API_BASE_URL}/api/health`,
  transcribeAudio: `${API_BASE_URL}/api/audio/transcribe`,
  speakAudio: `${API_BASE_URL}/api/audio/speak`,
  analyzeAnswer: `${API_BASE_URL}/api/analysis/analyze`,
  translateFeedback: `${API_BASE_URL}/api/translation/translate-feedback`,
};
