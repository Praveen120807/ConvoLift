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

export const FORMAL_LANGUAGES = [
  { code: 'as-IN', name: 'Assamese', nativeName: 'অসমীয়া' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'brx-IN', name: 'Bodo', nativeName: 'बड़ो' },
  { code: 'doi-IN', name: 'Dogri', nativeName: 'डोगरी' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'ks-IN', name: 'Kashmiri', nativeName: 'كٲشُر' },
  { code: 'kok-IN', name: 'Konkani', nativeName: 'कोंकणी' },
  { code: 'mai-IN', name: 'Maithili', nativeName: 'मैथिली' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'mni-IN', name: 'Manipuri (Meiteilon)', nativeName: 'মৈতৈলোন্' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'ne-IN', name: 'Nepali', nativeName: 'नेपाली' },
  { code: 'od-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'sa-IN', name: 'Sanskrit', nativeName: 'संस्कृतम्' },
  { code: 'sat-IN', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'sd-IN', name: 'Sindhi', nativeName: 'سنڌي' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'ur-IN', name: 'Urdu', nativeName: 'اردو' },
];

export const translateFormalSingle = async ({
  text,
  targetLanguage,
  reportId = null,
}) => {
  const response = await fetch(API_ENDPOINTS.translateFormal, {
    method: 'POST',
    headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      text,
      sourceLanguage: 'en-IN',
      targetLanguage,
      ...(reportId ? { reportId } : {}),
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
      payload?.message || 'Could not translate feedback with Sarvam Translate.'
    );
    err.status = response.status;
    err.errorCode = payload?.errorCode || null;
    throw err;
  }

  return response.json();
};

/**
 * Translates unique feedback strings using sarvam-translate:v1 (formal).
 * Uses sequential/chunk-safe calls without silently falling back to Mayura.
 */
export const translateFormalBatch = async ({
  texts = [],
  targetLanguage,
  reportId = null,
}) => {
  const map = {};
  const unique = Array.from(new Set(texts.filter((t) => typeof t === 'string' && t.trim())));

  for (const text of unique) {
    const res = await translateFormalSingle({ text, targetLanguage, reportId });
    map[text] = res.translatedText;
  }
  return map;
};
