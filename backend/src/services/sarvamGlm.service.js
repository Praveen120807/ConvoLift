import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

export const ALLOWED_CATEGORIES = ['Introduction', 'Technical', 'Behavioural', 'HR'];
export const ALLOWED_DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];

const CATEGORY_LOOKUP = new Map(ALLOWED_CATEGORIES.map((c) => [c.toLowerCase(), c]));
const DIFFICULTY_LOOKUP = new Map(ALLOWED_DIFFICULTIES.map((d) => [d.toLowerCase(), d]));

const MAX_DOMAIN_LENGTH = 120;
const MAX_JD_LENGTH = 4000;
const MIN_COUNT = 1;
const MAX_COUNT = 10;

const SYSTEM_PROMPT = `You are an expert interview question designer. Generate crisp, realistic, non-repetitive interview questions with targeted follow-up questions.
Output ONLY compact valid JSON (no markdown fences, no commentary outside JSON).

SCHEMA:
{
  "questions": [
    {
      "question": "Clear interview question text",
      "category": "Introduction | Technical | Behavioural | HR",
      "difficulty": "Beginner | Intermediate | Advanced",
      "focus": "Short 2-4 word evaluation focus",
      "tip": "One concise sentence tip for answering well",
      "followUps": ["Follow-up question 1", "Follow-up question 2"]
    }
  ]
}`;

const extractJsonString = (content) => {
  const trimmed = String(content || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
};

const mapGlmError = (statusCode, rawBody) => {
  let detail = null;
  try {
    const parsed = JSON.parse(rawBody);
    detail = parsed?.error?.message || parsed?.message || parsed?.detail || null;
  } catch {
    // Do not leak raw non-JSON upstream bodies
  }

  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam Token Factory authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Token Factory rate limit reached. Please wait and try again.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      detail
        ? `GLM-5.3 Flash rejected the request: ${detail}`
        : 'GLM-5.3 Flash rejected the question-generation request.'
    );
  }
  return createHttpError(
    502,
    'SARVAM_GLM_ERROR',
    detail
      ? `GLM-5.3 Flash returned an error: ${detail}`
      : `GLM-5.3 Flash returned an error (HTTP ${statusCode}).`
  );
};

export const validateGenerateQuestionsInput = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object.'
    );
  }

  const rawCategory = String(payload.category || 'Technical').trim();
  const category = CATEGORY_LOOKUP.get(rawCategory.toLowerCase());
  if (!category) {
    throw createHttpError(
      400,
      'INVALID_CATEGORY',
      `Invalid category "${rawCategory}". Allowed: ${ALLOWED_CATEGORIES.join(', ')}.`
    );
  }

  const rawDifficulty = String(payload.difficulty || 'Intermediate').trim();
  const difficulty = DIFFICULTY_LOOKUP.get(rawDifficulty.toLowerCase());
  if (!difficulty) {
    throw createHttpError(
      400,
      'INVALID_DIFFICULTY',
      `Invalid difficulty "${rawDifficulty}". Allowed: ${ALLOWED_DIFFICULTIES.join(', ')}.`
    );
  }

  const rawCount = payload.count === undefined ? 4 : Number(payload.count);
  if (!Number.isInteger(rawCount) || rawCount < MIN_COUNT || rawCount > MAX_COUNT) {
    throw createHttpError(
      400,
      'INVALID_COUNT',
      `"count" must be an integer between ${MIN_COUNT} and ${MAX_COUNT}.`
    );
  }

  const domain =
    typeof payload.domain === 'string'
      ? payload.domain.trim().slice(0, MAX_DOMAIN_LENGTH)
      : '';
  const skillLevel =
    typeof payload.skillLevel === 'string'
      ? payload.skillLevel.trim().slice(0, 80)
      : difficulty;
  const jobDescription =
    typeof payload.jobDescription === 'string'
      ? payload.jobDescription.trim().slice(0, MAX_JD_LENGTH)
      : '';
  const useResume = Boolean(payload.useResume);

  return {
    category,
    difficulty,
    count: rawCount,
    domain,
    skillLevel,
    jobDescription,
    useResume,
  };
};

export const validateGeneratedQuestions = (
  rawContent,
  fallbackCategory = 'Technical',
  fallbackDifficulty = 'Intermediate'
) => {
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    throw createHttpError(
      502,
      'INVALID_GLM_RESPONSE',
      'GLM-5.3 Flash returned an empty response.'
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(extractJsonString(rawContent));
  } catch {
    throw createHttpError(
      502,
      'INVALID_GLM_RESPONSE',
      'GLM-5.3 Flash returned malformed JSON.'
    );
  }

  const items = Array.isArray(parsed?.questions)
    ? parsed.questions
    : Array.isArray(parsed)
      ? parsed
      : null;

  if (!items || items.length === 0) {
    throw createHttpError(
      502,
      'INVALID_GLM_RESPONSE',
      'GLM-5.3 Flash response did not contain any questions.'
    );
  }

  const normalized = items
    .filter((item) => item && typeof item === 'object')
    .slice(0, MAX_COUNT)
    .map((item, idx) => {
      const qText = typeof item.question === 'string' ? item.question.trim() : '';
      if (!qText) return null;

      const cat =
        CATEGORY_LOOKUP.get(String(item.category || '').toLowerCase()) ||
        fallbackCategory;
      const diff =
        DIFFICULTY_LOOKUP.get(String(item.difficulty || '').toLowerCase()) ||
        fallbackDifficulty;

      const followUps = Array.isArray(item.followUps)
        ? item.followUps
            .filter((f) => typeof f === 'string' && f.trim().length > 0)
            .map((f) => f.trim().slice(0, 300))
            .slice(0, 3)
        : [];

      return {
        id: `glm-${Date.now()}-${idx}`,
        question: qText.slice(0, 480),
        category: cat,
        difficulty: diff,
        focus:
          typeof item.focus === 'string' && item.focus.trim()
            ? item.focus.trim().slice(0, 80)
            : 'Clarity & structure',
        tip:
          typeof item.tip === 'string' && item.tip.trim()
            ? item.tip.trim().slice(0, 300)
            : 'Give a direct, concrete answer supported by an example.',
        durationSeconds: diff === 'Beginner' ? 60 : diff === 'Advanced' ? 120 : 90,
        followUps,
      };
    })
    .filter(Boolean);

  if (normalized.length === 0) {
    throw createHttpError(
      502,
      'INVALID_GLM_RESPONSE',
      'GLM-5.3 Flash returned no valid interview questions.'
    );
  }

  return normalized;
};

export const generateInterviewQuestionsWithGlm = async (
  {
    category,
    difficulty,
    count,
    domain = '',
    skillLevel = '',
    jobDescription = '',
    resumeSummary = null,
  },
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

  const contextParts = [
    `Interview Category: ${category}`,
    `Difficulty Level: ${difficulty}`,
    `Candidate Skill Level: ${skillLevel || difficulty}`,
    `Number of Questions: ${count}`,
  ];
  if (domain) contextParts.push(`Technical Domain: ${domain}`);
  if (jobDescription) {
    contextParts.push(`Target Job Description:\n${jobDescription}`);
  }
  if (resumeSummary) {
    contextParts.push(`Candidate Resume Profile:\n${JSON.stringify(resumeSummary)}`);
  }

  const userPrompt = `${contextParts.join('\n\n')}\n\nGenerate exactly ${count} tailored interview questions with 2 follow-up questions each.`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.sarvamGlmTimeoutMs);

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
        model: env.sarvamGlmModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.4,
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
        'GLM-5.3 Flash question generation timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Token Factory (GLM-5.3 Flash).'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapGlmError(response.status, rawBody);
  }

  let envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_GLM_RESPONSE',
      'GLM-5.3 Flash returned an invalid JSON envelope.'
    );
  }

  const content = envelope?.choices?.[0]?.message?.content;
  const questions = validateGeneratedQuestions(content, category, difficulty);

  return {
    questions,
    model: typeof envelope?.model === 'string' ? envelope.model : env.sarvamGlmModel,
    provider: 'Sarvam Token Factory (GLM-5.3 Flash)',
  };
};
