import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

const MAX_QUESTION_LENGTH = 500;
const MAX_TRANSCRIPT_LENGTH = 8000;

const SYSTEM_PROMPT = `You are an expert English communication and interview coach evaluating a candidate's spoken answer transcript.

Rules:
1. Evaluate ONLY based on linguistic evidence present in the transcript.
2. NEVER claim to measure actual vocal confidence, tone of voice, pronunciation, accent, or body language from text alone.
3. Evaluate across: grammar correctness, sentence construction, vocabulary quality, clarity of communication, relevance to the question, professional communication, answer structure, and linguistic confidence indicators (hedging, filler phrasing, clarity).
4. Respond with ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary outside JSON):

{
  "overallScore": <integer 0-100>,
  "categoryScores": {
    "grammar": <integer 0-100>,
    "vocabulary": <integer 0-100>,
    "clarity": <integer 0-100>,
    "relevance": <integer 0-100>,
    "structure": <integer 0-100>
  },
  "strengths": ["<specific strength grounded in the transcript>"],
  "grammarCorrections": [
    {
      "original": "<exact or close phrase from transcript>",
      "corrected": "<grammatically corrected version>",
      "explanation": "<concise explanation>"
    }
  ],
  "vocabularySuggestions": [
    {
      "original": "<word or phrase from transcript>",
      "suggestion": "<stronger professional alternative>",
      "reason": "<why it improves the answer>"
    }
  ],
  "weakSentences": ["<sentence or clause from the transcript that could be tighter or clearer>"],
  "improvedAnswer": "<a concise, professionally improved version of the candidate's own answer>",
  "recommendations": ["<actionable recommendation 1>", "<actionable recommendation 2>", "<actionable recommendation 3>"]
}

Keep scores realistic and indicative. Provide exactly 3 specific, actionable recommendations.`;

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

  return { question, transcript };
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

  if (!isStringArray(parsed.recommendations)) {
    throw createHttpError(
      502,
      'INVALID_ANALYSIS_RESPONSE',
      'Sarvam 105B response has invalid recommendations.'
    );
  }

  return {
    overallScore: clampRoundedScore(parsed.overallScore),
    categoryScores: {
      grammar: clampRoundedScore(cs.grammar),
      vocabulary: clampRoundedScore(cs.vocabulary),
      clarity: clampRoundedScore(cs.clarity),
      relevance: clampRoundedScore(cs.relevance),
      structure: clampRoundedScore(cs.structure),
    },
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
  { question, transcript },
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
            content: `Interview Question:\n${question}\n\nCandidate Transcript:\n${transcript}`,
          },
        ],
        temperature: 0.2,
        max_tokens: 4096,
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
    const reason = choice?.finish_reason === 'length'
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
