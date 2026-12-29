const rawBaseUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export const API_ENDPOINTS = {
  health: `${API_BASE_URL}/api/health`,
  auth: {
    register: `${API_BASE_URL}/api/auth/register`,
    login: `${API_BASE_URL}/api/auth/login`,
    me: `${API_BASE_URL}/api/auth/me`,
  },
  sessions: `${API_BASE_URL}/api/sessions`,
  recurringMistakes: `${API_BASE_URL}/api/sessions/recurring-mistakes`,
  reports: (sessionId) => `${API_BASE_URL}/api/reports/${encodeURIComponent(sessionId)}`,
  transcribeAudio: `${API_BASE_URL}/api/audio/transcribe`,
  speakAudio: `${API_BASE_URL}/api/audio/speak`,
  analyzeAnswer: `${API_BASE_URL}/api/analysis/analyze`,
  translateFeedback: `${API_BASE_URL}/api/translation/translate-feedback`,
  translateFormal: `${API_BASE_URL}/api/translation/translate-formal`,
  formalLanguages: `${API_BASE_URL}/api/translation/formal-languages`,
  resumes: {
    current: `${API_BASE_URL}/api/resumes/current`,
    upload: `${API_BASE_URL}/api/resumes/upload`,
    status: (resumeId) =>
      `${API_BASE_URL}/api/resumes/${encodeURIComponent(resumeId)}/status`,
    questions: (resumeId) =>
      `${API_BASE_URL}/api/resumes/${encodeURIComponent(resumeId)}/questions`,
    remove: (resumeId) =>
      `${API_BASE_URL}/api/resumes/${encodeURIComponent(resumeId)}`,
  },
  dictate: {
    refine: `${API_BASE_URL}/api/dictate/refine`,
    bySession: (sessionId) =>
      `${API_BASE_URL}/api/dictate/${encodeURIComponent(sessionId)}`,
  },
  prism: {
    evaluate: `${API_BASE_URL}/api/prism/evaluate`,
    bySession: (sessionId) =>
      `${API_BASE_URL}/api/prism/${encodeURIComponent(sessionId)}`,
  },
  questions: {
    generate: `${API_BASE_URL}/api/questions/generate`,
  },
  embeddings: {
    match: `${API_BASE_URL}/api/embeddings/match`,
    byResume: (resumeId) =>
      `${API_BASE_URL}/api/embeddings/match/${encodeURIComponent(resumeId)}`,
  },
  voices: {
    current: `${API_BASE_URL}/api/voices/current`,
    create: `${API_BASE_URL}/api/voices/create`,
    speak: `${API_BASE_URL}/api/voices/speak`,
  },
  testAssessments: {
    list: `${API_BASE_URL}/api/test-assessments`,
    analytics: `${API_BASE_URL}/api/test-assessments/analytics`,
    intelligence: (language = 'all') =>
      `${API_BASE_URL}/api/test-assessments/intelligence?language=${encodeURIComponent(language)}`,
    achievements: (tz = 'UTC') =>
      `${API_BASE_URL}/api/test-assessments/achievements?tz=${encodeURIComponent(tz)}`,
    create: `${API_BASE_URL}/api/test-assessments`,
    byId: (id) => `${API_BASE_URL}/api/test-assessments/${encodeURIComponent(id)}`,
    start: (id) => `${API_BASE_URL}/api/test-assessments/${encodeURIComponent(id)}/start`,
    answer: (id) => `${API_BASE_URL}/api/test-assessments/${encodeURIComponent(id)}/answer`,
    complete: (id) => `${API_BASE_URL}/api/test-assessments/${encodeURIComponent(id)}/complete`,
  },
};
