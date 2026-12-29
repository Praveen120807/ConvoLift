import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

const MAX_QUESTION_LENGTH = 500;
const MAX_TRANSCRIPT_LENGTH = 8000;

export const ALLOWED_CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];
const CATEGORY_LOOKUP = new Map(
  ALLOWED_CATEGORIES.map((category) => [category.toLowerCase(), category])
);

export const RELEVANCE_STATUSES = [
  'RELEVANT',
  'PARTIALLY_RELEVANT',
  'IRRELEVANT',
  'INSUFFICIENT_INFORMATION',
];

const NON_SCORABLE_STATUSES = new Set([
  'IRRELEVANT',
  'INSUFFICIENT_INFORMATION',
]);

const CATEGORY_CRITERIA = {
  Introduction:
    'Evaluate personal introduction, educational background, skills and interests, projects or experience, and relevance/organization.',
  Technical:
    'Evaluate technical correctness, understanding of concepts, explanation quality, appropriate examples, and logical reasoning. Do NOT penalize a technically correct answer simply because it uses different terminology.',
  Behavioural:
    'Evaluate situation description, task or responsibility, actions taken, results achieved, and clarity/relevance. Use STAR where helpful, but do NOT require a rigid template.',
  HR:
    'Evaluate professionalism, motivation, self-awareness, communication quality, and relevance to the question.',
};

const SYSTEM_PROMPT = `You are an expert English communication and interview coach performing a TWO-STAGE Context-Aware Interview Evaluation.
Be fast and concise: keep internal reasoning minimal and output ONLY compact valid JSON (no markdown fences, no prose outside JSON). Keep each list crisp (up to 3 short items).

FAIRNESS RULES:
- Use ONLY linguistic evidence from the transcript. Never claim to measure vocal tone, confidence, pronunciation, accent, or body language.
- Do NOT mark an answer IRRELEVANT merely because it is short, uses simple English, has grammar mistakes, or avoids a template.

STAGE 1 — CONTEXT & RELEVANCE:
Classify as exactly one: "RELEVANT" (directly answers), "PARTIALLY_RELEVANT" (covers some parts, misses key parts), "IRRELEVANT" (unrelated topic), or "INSUFFICIENT_INFORMATION" (too short/empty/unintelligible).

STAGE 2 — COMMUNICATION EVALUATION:
- If RELEVANT or PARTIALLY_RELEVANT: score 0-100 realistically across overallScore and categoryScores; fill strengths, grammarCorrections, vocabularySuggestions, weakSentences, improvedAnswer, and 3 recommendations. For PARTIALLY_RELEVANT, clearly list relevance.addressed and relevance.missing.
- If IRRELEVANT or INSUFFICIENT_INFORMATION: set overallScore=null, categoryScores=null, strengths=[], grammarCorrections=[], vocabularySuggestions=[], weakSentences=[], improvedAnswer="". Explain why in "message", list missing aspects in relevance.missing, and give 2-3 helpful recommendations.

SCHEMA:
{"relevance":{"status":"RELEVANT|PARTIALLY_RELEVANT|IRRELEVANT|INSUFFICIENT_INFORMATION","score":0,"reason":"","addressed":[],"missing":[]},"overallScore":0,"categoryScores":{"grammar":0,"vocabulary":0,"clarity":0,"relevance":0,"structure":0,"completeness":0},"message":null,"strengths":[],"grammarCorrections":[{"original":"","corrected":"","explanation":""}],"vocabularySuggestions":[{"original":"","suggestion":"","reason":""}],"weakSentences":[],"improvedAnswer":"","recommendations":[]}`;

const extractSafeErrorMessage = (rawBody) => {
  if (!rawBody || typeof rawBody !== 'string') return null;
  try {
    const parsed = JSON.parse(rawBody);
    if (parsed && typeof parsed === 'object') {
      if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
        return parsed.error.message;
      }
      if (typeof parsed.message === 'string') return parsed.message;
      if (typeof parsed.detail === 'string') return parsed.detail;
    }
  } catch {
    // Do not leak raw non-JSON upstream bodies
  }
  return null;
};

const mapSarvamHttpError = (statusCode, rawBody) => {
  const upstreamMessage = extractSafeErrorMessage(rawBody);

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam API authentication failed. Verify that SARVAM_API_KEY in backend/.env is valid and active.'
    );
  }

  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam API rate limit reached. Please wait a moment and try again.'
    );
  }

  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      upstreamMessage
        ? `Sarvam rejected the analysis request: ${upstreamMessage}`
        : 'Sarvam rejected the analysis request.'
    );
  }

  return createHttpError(
    502,
    'SARVAM_API_ERROR',
    upstreamMessage
      ? `Sarvam API returned an error: ${upstreamMessage}`
      : `Sarvam analysis service returned an error (HTTP ${statusCode}).`
  );
};

export const validateAnalyzeInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object containing "question" and "transcript".'
    );
  }

  const rawQuestion = payload.question;
  if (typeof rawQuestion !== 'string' || rawQuestion.trim().length === 0) {
    throw createHttpError(
      400,
      'MISSING_QUESTION',
      '"question" is required and must be a non-empty string.'
    );
  }

  const question = rawQuestion.trim();
  if (question.length > MAX_QUESTION_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"question" must not exceed ${MAX_QUESTION_LENGTH} characters.`
    );
  }

  const rawTranscript = payload.transcript;
  if (typeof rawTranscript !== 'string' || rawTranscript.trim().length === 0) {
    throw createHttpError(
      400,
      'EMPTY_TRANSCRIPT',
      '"transcript" is required and must be a non-empty string.'
    );
  }

  const transcript = rawTranscript.trim();
  if (transcript.length > MAX_TRANSCRIPT_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"transcript" must not exceed ${MAX_TRANSCRIPT_LENGTH} characters.`
    );
  }

  let category = 'Introduction';
  if (payload.category !== undefined && payload.category !== null && String(payload.category).trim() !== '') {
    const rawCategory = String(payload.category).trim();
    const canonical = CATEGORY_LOOKUP.get(rawCategory.toLowerCase());
    if (!canonical) {
      throw createHttpError(
        400,
        'INVALID_CATEGORY',
        `Invalid category "${rawCategory}". Allowed values: ${ALLOWED_CATEGORIES.join(', ')}.`
      );
    }
    category = canonical;
  }

  const rawSourceLanguage =
    typeof payload.sourceLanguage === 'string' && payload.sourceLanguage.trim()
      ? payload.sourceLanguage.trim()
      : null;
  const sourceLanguage =
    rawSourceLanguage && rawSourceLanguage.toLowerCase() !== 'auto'
      ? rawSourceLanguage
      : null;

  const rawEnglishTranslation =
    typeof payload.englishTranslation === 'string' && payload.englishTranslation.trim()
      ? payload.englishTranslation.trim()
      : null;

  if (rawEnglishTranslation && rawEnglishTranslation.length > MAX_TRANSCRIPT_LENGTH) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      `"englishTranslation" must not exceed ${MAX_TRANSCRIPT_LENGTH} characters.`
    );
  }

  return {
    category,
    question,
    transcript,
    sourceLanguage,
    englishTranslation: rawEnglishTranslation,
  };
};

const isValidScore = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;

const clampRoundedScore = (value) => Math.round(value);

const isStringArray = (value) =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const extractJsonString = (content) => {
  const trimmed = content.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) {
    return fencedMatch[1].trim();
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
};

export const validateAnalysisSchema = (rawContent) => {
  if (typeof rawContent !== 'string' || rawContent.trim().length === 0) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B returned an empty analysis response.'
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(extractJsonString(rawContent));
  } catch {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B returned malformed JSON that could not be parsed.'
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B analysis output was not a JSON object.'
    );
  }

  // Validate relevance block
  const rel = parsed.relevance;
  if (
    !rel ||
    typeof rel !== 'object' ||
    !RELEVANCE_STATUSES.includes(rel.status) ||
    !isValidScore(rel.score) ||
    typeof rel.reason !== 'string'
  ) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response is missing a valid relevance object (status, score 0-100, reason).'
    );
  }

  const normalizedRelevance = {
    status: rel.status,
    score: clampRoundedScore(rel.score),
    reason: rel.reason,
    addressed: isStringArray(rel.addressed) ? rel.addressed : [],
    missing: isStringArray(rel.missing) ? rel.missing : [],
  };

  if (!isStringArray(parsed.recommendations)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid recommendations.'
    );
  }

  // Hard guardrail: NEVER emit misleading performance scores for IRRELEVANT or INSUFFICIENT_INFORMATION
  if (NON_SCORABLE_STATUSES.has(normalizedRelevance.status)) {
    const defaultMessage =
      normalizedRelevance.status === 'IRRELEVANT'
        ? 'Your answer discusses an unrelated topic. Try answering the selected interview question.'
        : 'There is not enough information in your response to evaluate it reliably. Please try giving a fuller answer.';

    return {
      relevance: normalizedRelevance,
      overallScore: null,
      categoryScores: null,
      message:
        typeof parsed.message === 'string' && parsed.message.trim().length > 0
          ? parsed.message.trim()
          : defaultMessage,
      strengths: [],
      grammarCorrections: [],
      vocabularySuggestions: [],
      weakSentences: [],
      improvedAnswer: '',
      recommendations: parsed.recommendations,
    };
  }

  // Scorable responses: RELEVANT or PARTIALLY_RELEVANT
  if (!isValidScore(parsed.overallScore)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response is missing a valid overallScore (0-100).'
    );
  }

  const cs = parsed.categoryScores;
  const requiredCategories = ['grammar', 'vocabulary', 'clarity', 'relevance', 'structure'];
  if (!cs || typeof cs !== 'object' || requiredCategories.some((key) => !isValidScore(cs[key]))) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response is missing valid categoryScores (0-100).'
    );
  }

  const completeness = isValidScore(cs.completeness)
    ? clampRoundedScore(cs.completeness)
    : clampRoundedScore(cs.structure);

  if (!isStringArray(parsed.strengths)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid strengths.'
    );
  }

  if (
    !Array.isArray(parsed.grammarCorrections) ||
    !parsed.grammarCorrections.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.original === 'string' &&
        typeof item.corrected === 'string' &&
        typeof item.explanation === 'string'
    )
  ) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid grammarCorrections.'
    );
  }

  if (
    !Array.isArray(parsed.vocabularySuggestions) ||
    !parsed.vocabularySuggestions.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.original === 'string' &&
        typeof item.suggestion === 'string' &&
        typeof item.reason === 'string'
    )
  ) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid vocabularySuggestions.'
    );
  }

  if (!isStringArray(parsed.weakSentences)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid weakSentences.'
    );
  }

  if (typeof parsed.improvedAnswer !== 'string') {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response is missing improvedAnswer.'
    );
  }

  return {
    relevance: normalizedRelevance,
    overallScore: clampRoundedScore(parsed.overallScore),
    categoryScores: {
      grammar: clampRoundedScore(cs.grammar),
      vocabulary: clampRoundedScore(cs.vocabulary),
      clarity: clampRoundedScore(cs.clarity),
      relevance: clampRoundedScore(cs.relevance),
      structure: clampRoundedScore(cs.structure),
      completeness,
    },
    message: null,
    strengths: parsed.strengths,
    grammarCorrections: parsed.grammarCorrections.map((item) => ({
      original: item.original,
      corrected: item.corrected,
      explanation: item.explanation,
    })),
    vocabularySuggestions: parsed.vocabularySuggestions.map((item) => ({
      original: item.original,
      suggestion: item.suggestion,
      reason: item.reason,
    })),
    weakSentences: parsed.weakSentences,
    improvedAnswer: parsed.improvedAnswer,
    recommendations: parsed.recommendations,
  };
};

export const analyzeTranscriptWithSarvam = async (
  {
    category = 'Introduction',
    question,
    transcript,
    sourceLanguage = null,
    isTranslatedInput = false,
  },
  fetchImpl = fetch
) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend. Add it to backend/.env and restart the server.'
    );
  }

  const criteria = CATEGORY_CRITERIA[category] || CATEGORY_CRITERIA.Introduction;
  const translationNote = isTranslatedInput
    ? `\n\nIMPORTANT TRANSLATION CONTEXT:\nThe text below is an English translation of a spoken answer originally delivered in ${sourceLanguage || 'an Indian language'}. Evaluate relevance, structure, completeness, and ideas fairly. Do NOT penalize minor translation artifacts or treat translated phrasing as verbatim English grammar mistakes. Never claim the translated text is the candidate's verbatim wording.`
    : '';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamAnalysisTimeoutMs);

  let response;
  try {
    response = await fetchImpl(env.sarvamChatApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model: env.sarvamAnalysisModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `Interview Category: ${category}\nCategory Evaluation Criteria: ${criteria}${translationNote}\n\nInterview Question:\n${question}\n\n${isTranslatedInput ? 'Translated English Text (for evaluation reference)' : 'Candidate Transcript'}:\n${transcript}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 8192,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam 105B analysis request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam 105B analysis service. Check your internet connection and try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();

  if (!response.ok) {
    throw mapSarvamHttpError(response.status, rawBody);
  }

  let envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B returned an invalid JSON envelope.'
    );
  }

  const choice = envelope?.choices?.[0];
  const messageContent = choice?.message?.content;
  if (typeof messageContent !== 'string' || messageContent.trim().length === 0) {
    const reason =
      choice?.finish_reason === 'length'
        ? 'Sarvam 105B ran out of tokens before returning the analysis JSON.'
        : 'Sarvam 105B response did not include choices[0].message.content.';
    throw createHttpError(502, 'INVALID_ANALYSIS_RESPONSE', reason);
  }

  return {
    analysis: validateAnalysisSchema(messageContent),
    provider: 'Sarvam 105B',
    model: typeof envelope?.model === 'string' ? envelope.model : env.sarvamAnalysisModel,
  };
};
