import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

export const LOW_CONFIDENCE_THRESHOLD = 0.55;

export const RELEVANCE_OPTIONS = [
  'RELEVANT',
  'PARTIALLY_RELEVANT',
  'IRRELEVANT',
  'INSUFFICIENT_INFORMATION',
];

export const SPECIFICITY_LEVELS = [
  'none',
  'vague',
  'moderate',
  'specific',
  'highly_specific',
];

const mapPrismError = (statusCode, rawBody) => {
  let detail = null;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || parsed?.detail || null;
  } catch {
    // Do not leak raw non-JSON upstream payloads
  }

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam Prism authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Prism rate limit reached. Please wait a moment and try again.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      detail
        ? `Sarvam Prism rejected the decision request: ${detail}`
        : 'Sarvam Prism rejected the decision request.'
    );
  }
  return createHttpError(
    502,
    'SARVAM_PRISM_ERROR',
    detail
      ? `Sarvam Prism returned an error: ${detail}`
      : `Sarvam Prism returned an error (HTTP ${statusCode}).`
  );
};

const round4 = (n) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null;

const normalizeNoul = (answer) => {
  if (!answer || typeof answer !== 'object') {
    return { value: null, yesProbability: null, noProbability: null, confidence: null };
  }

  const probs = answer.probabilities && typeof answer.probabilities === 'object'
    ? answer.probabilities
    : {};

  const yesProb =
    typeof answer.noul === 'number' && Number.isFinite(answer.noul)
      ? answer.noul
      : typeof probs.yes === 'number'
        ? probs.yes
        : typeof probs.true === 'number'
          ? probs.true
          : typeof answer.probability === 'number'
            ? answer.probability
            : null;

  const noProb =
    typeof probs.no === 'number'
      ? probs.no
      : typeof probs.false === 'number'
        ? probs.false
        : yesProb !== null
          ? Math.max(0, 1 - yesProb)
          : null;

  const value =
    typeof answer.answer === 'boolean'
      ? answer.answer
      : typeof answer.choice === 'string'
        ? answer.choice.toLowerCase() === 'yes' || answer.choice.toLowerCase() === 'true'
        : yesProb !== null
          ? yesProb >= 0.5
          : null;

  const confidence =
    typeof answer.confidence === 'number'
      ? answer.confidence
      : yesProb !== null && noProb !== null
        ? Math.abs(yesProb - noProb)
        : null;

  return {
    value,
    yesProbability: round4(yesProb),
    noProbability: round4(noProb),
    confidence: round4(confidence),
  };
};

const normalizeProbMap = (rawProbs) => {
  if (!rawProbs || typeof rawProbs !== 'object' || Array.isArray(rawProbs)) return {};
  const out = {};
  for (const [k, v] of Object.entries(rawProbs)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = round4(v);
    }
  }
  return out;
};

export const normalizePrismAnswers = (rawAnswers, model = env.sarvamPrismModel) => {
  if (!rawAnswers || typeof rawAnswers !== 'object') {
    throw createHttpError(
      502,
      'INVALID_PRISM_RESPONSE',
      'Sarvam Prism response did not contain a valid answers object.'
    );
  }

  const rel = rawAnswers.relevance || {};
  const rawChoice = typeof rel.choice === 'string' ? rel.choice.trim() : '';
  const relevanceChoice = RELEVANCE_OPTIONS.includes(rawChoice)
    ? rawChoice
    : 'PARTIALLY_RELEVANT';
  const relevanceProbabilities = normalizeProbMap(rel.probabilities);
  const relevanceConfidence = round4(
    typeof rel.confidence === 'number' ? rel.confidence : null
  );

  const addressesQuestion = normalizeNoul(rawAnswers.addresses_question);
  const containsEvidence = normalizeNoul(rawAnswers.contains_evidence);
  const containsExamples = normalizeNoul(rawAnswers.contains_examples);

  const spec = rawAnswers.specificity || {};
  const specificityScore = round4(
    typeof spec.score === 'number' ? spec.score : null
  );
  const specificityProbabilities = normalizeProbMap(spec.probabilities);
  const levelIndex =
    specificityScore !== null
      ? Math.max(0, Math.min(SPECIFICITY_LEVELS.length - 1, Math.round(specificityScore)))
      : null;
  const specificityLevel =
    levelIndex !== null ? SPECIFICITY_LEVELS[levelIndex] : null;

  // Conservative low-confidence handling: never rely solely on uncertain Prism signals
  const isLowConfidence =
    (relevanceConfidence !== null && relevanceConfidence < LOW_CONFIDENCE_THRESHOLD) ||
    (addressesQuestion.confidence !== null &&
      addressesQuestion.confidence < LOW_CONFIDENCE_THRESHOLD);

  const needsReview =
    isLowConfidence ||
    relevanceChoice === 'IRRELEVANT' ||
    relevanceChoice === 'INSUFFICIENT_INFORMATION';

  return {
    model,
    relevanceChoice,
    relevanceConfidence,
    relevanceProbabilities,
    addressesQuestion,
    containsEvidence,
    containsExamples,
    specificityScore,
    specificityLevel,
    specificityProbabilities,
    isLowConfidence,
    needsReview,
    rawAnswers,
  };
};

/**
 * Evaluates a candidate's transcript using Sarvam Prism Decisions API (POST /v2/systemone).
 * Uses all three typed question formats: choice, noul, and score.
 * Explicitly instructs the decision engine not to penalize short answers,
 * simple English, or grammar mistakes.
 */
export const evaluateAnswerWithPrism = async (
  { category = 'Introduction', question, transcript },
  fetchImpl = fetch
) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }

  const payload = {
    model: env.sarvamPrismModel,
    state: {
      interview_category: category,
      interview_question: question,
      candidate_transcript: transcript,
    },
    questions: {
      relevance: {
        type: 'choice',
        instructions:
          'How well does the candidate_transcript address the interview_question for the interview_category? Do NOT penalize short answers, simple English, or grammar mistakes.',
        criteria: {
          RELEVANT:
            'Directly addresses the core intent of the interview question, even if concise or containing grammar errors.',
          PARTIALLY_RELEVANT:
            'Touches on part of the question or stays in the right domain but misses important asked aspects.',
          IRRELEVANT:
            'Discusses an unrelated topic or does not attempt to answer the interview question.',
          INSUFFICIENT_INFORMATION:
            'Empty, unintelligible, or lacks enough substance to determine relevance reliably.',
        },
      },
      addresses_question: {
        type: 'noul',
        instructions:
          'Does the candidate_transcript meaningfully address what the interview_question asks? Simple English and grammar mistakes must NOT cause a no.',
      },
      contains_evidence: {
        type: 'noul',
        instructions:
          'Does the candidate_transcript include relevant supporting evidence such as skills, coursework, projects, actions, reasoning, or facts?',
      },
      contains_examples: {
        type: 'noul',
        instructions:
          'Does the candidate_transcript include at least one practical or concrete example illustrating a point (when appropriate for the question)?',
      },
      specificity: {
        type: 'score',
        instructions:
          'Rate the specificity of details in candidate_transcript relevant to the interview_question. Concise direct answers can still be specific.',
        criteria: SPECIFICITY_LEVELS,
      },
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamPrismTimeoutMs);

  let response;
  try {
    response = await fetchImpl(env.sarvamPrismApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Prism decision request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Prism decision service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapPrismError(response.status, rawBody);
  }

  let envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_PRISM_RESPONSE',
      'Sarvam Prism returned an invalid JSON response.'
    );
  }

  const model =
    typeof envelope?.model === 'string' ? envelope.model : env.sarvamPrismModel;

  return normalizePrismAnswers(envelope?.answers, model);
};
