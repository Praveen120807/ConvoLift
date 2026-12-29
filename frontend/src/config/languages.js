/**
 * Centralized ConvoLift language registry (all 22 scheduled Indian languages + English).
 * Mirrors backend/src/config/languages.js so capability flags stay strictly aligned.
 */

export const ALL_LANGUAGES = [
  { code: 'en-IN', name: 'English', nativeName: 'English', label: 'English (en-IN)', rtl: false, stt: true, tts: true, ttsEnabled: true, voiceCloning: true, mayura: true, mayuraEnabled: true, formalTranslate: true, formalTarget: false, evaluation: 'tested' },
  { code: 'as-IN', name: 'Assamese', nativeName: 'অসমীয়া', label: 'Assamese (as-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', label: 'Bengali (bn-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'brx-IN', name: 'Bodo', nativeName: 'बड़ो', label: 'Bodo (brx-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'doi-IN', name: 'Dogri', nativeName: 'डोगरी', label: 'Dogri (doi-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', label: 'Gujarati (gu-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', label: 'Hindi (hi-IN)', rtl: false, stt: true, tts: true, ttsEnabled: true, voiceCloning: true, mayura: true, mayuraEnabled: true, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', label: 'Kannada (kn-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'ks-IN', name: 'Kashmiri', nativeName: 'كٲشُر', label: 'Kashmiri (ks-IN)', rtl: true, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'kok-IN', name: 'Konkani', nativeName: 'कोंकणी', label: 'Konkani (kok-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'mai-IN', name: 'Maithili', nativeName: 'मैथिली', label: 'Maithili (mai-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം', label: 'Malayalam (ml-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'mni-IN', name: 'Manipuri (Meiteilon)', nativeName: 'মৈতৈলোন্', label: 'Manipuri (mni-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', label: 'Marathi (mr-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'ne-IN', name: 'Nepali', nativeName: 'नेपाली', label: 'Nepali (ne-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'od-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', label: 'Odia (od-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', label: 'Punjabi (pa-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'sa-IN', name: 'Sanskrit', nativeName: 'संस्कृतम्', label: 'Sanskrit (sa-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'sat-IN', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', label: 'Santali (sat-IN)', rtl: false, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'sd-IN', name: 'Sindhi', nativeName: 'سنڌي', label: 'Sindhi (sd-IN)', rtl: true, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', label: 'Tamil (ta-IN)', rtl: false, stt: true, tts: true, ttsEnabled: false, voiceCloning: true, mayura: true, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', label: 'Telugu (te-IN)', rtl: false, stt: true, tts: true, ttsEnabled: true, voiceCloning: true, mayura: true, mayuraEnabled: true, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
  { code: 'ur-IN', name: 'Urdu', nativeName: 'اردو', label: 'Urdu (ur-IN)', rtl: true, stt: true, tts: false, ttsEnabled: false, voiceCloning: false, mayura: false, mayuraEnabled: false, formalTranslate: true, formalTarget: true, evaluation: 'unverified' },
];

export const VOICE_CLONE_MIN_SECONDS = 5;
export const VOICE_CLONE_MAX_SECONDS = 30;
export const VOICE_CLONE_RECOMMENDED_RANGE = '10–15 seconds';

export const BULBUL_LANGUAGES = ALL_LANGUAGES.filter((l) => l.ttsEnabled).map(
  ({ code, label }) => ({ code, label })
);

export const CLONE_LANGUAGES = ALL_LANGUAGES.filter((l) => l.voiceCloning).map(
  ({ code, label }) => ({ code, label })
);

export const isCloneLanguageSupported = (code) =>
  ALL_LANGUAGES.some((l) => l.code === code && l.voiceCloning);

export const isBulbulLanguageEnabled = (code) =>
  ALL_LANGUAGES.some((l) => l.code === code && l.ttsEnabled);

export const isRtlLanguage = (code) =>
  ALL_LANGUAGES.some((l) => l.code === code && l.rtl);

export const ALLOWED_VOICE_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/wav',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/aac',
];

export const MAX_VOICE_AUDIO_BYTES = 4 * 1024 * 1024;

/**
 * Reads audio duration (in seconds) in the browser using HTMLMediaElement metadata.
 * Returns null if the browser cannot determine duration for the container format.
 */
export const probeAudioDurationSeconds = (blob) =>
  new Promise((resolve) => {
    if (!blob || typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const done = (val) => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(val) && val > 0 ? val : null);
    };
    const timer = setTimeout(() => done(null), 4000);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      done(audio.duration);
    };
    audio.onerror = () => {
      clearTimeout(timer);
      done(null);
    };
    audio.src = url;
  });

export const validateVoiceSampleDuration = (durationSeconds) => {
  if (durationSeconds === null || durationSeconds === undefined || !Number.isFinite(durationSeconds)) {
    return null; // Unmeasurable in browser (backend/provider remains final authority)
  }
  if (durationSeconds < VOICE_CLONE_MIN_SECONDS) {
    return `Audio sample is too short (${Math.round(durationSeconds)}s). Please provide at least ${VOICE_CLONE_MIN_SECONDS} seconds (${VOICE_CLONE_RECOMMENDED_RANGE} recommended).`;
  }
  if (durationSeconds > VOICE_CLONE_MAX_SECONDS) {
    return `Audio sample is too long (${Math.round(durationSeconds)}s). Please keep it under ${VOICE_CLONE_MAX_SECONDS} seconds (${VOICE_CLONE_RECOMMENDED_RANGE} recommended).`;
  }
  return null;
};
