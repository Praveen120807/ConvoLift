import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { createHttpError } from '../utils/validation.util.js';

export const MATCH_THRESHOLDS = {
  matched: 0.84,
  partial: 0.77,
};

const MAX_TEXT_LENGTH = 1000;
const MAX_BATCH_SIZE = 64;

export const normalizeTextForEmbedding = (text) =>
  String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, MAX_TEXT_LENGTH);

export const hashNormalizedText = (text) =>
  crypto
    .createHash('sha256')
    .update(normalizeTextForEmbedding(text).toLowerCase())
    .digest('hex');

export const normalizeVector = (vector) => {
  if (!Array.isArray(vector) || vector.length === 0) {
    throw createHttpError(
      502,
      'INVALID_EMBEDDING_RESPONSE',
      'Embedding vector must be a non-empty numeric array.'
    );
  }
  let sumSq = 0;
  const cleaned = new Array(vector.length);
  for (let i = 0; i < vector.length; i++) {
    const val = Number(vector[i]);
    if (!Number.isFinite(val)) {
      throw createHttpError(
        502,
        'INVALID_EMBEDDING_RESPONSE',
        'Embedding vector contains non-finite values.'
      );
    }
    cleaned[i] = val;
    sumSq += val * val;
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) {
    return cleaned;
  }
  for (let i = 0; i < cleaned.length; i++) {
    cleaned[i] = cleaned[i] / norm;
  }
  return cleaned;
};

export const cosineSimilarity = (vecA, vecB) => {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  const sim = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(-1, Math.min(1, sim));
};

const round3 = (n) => Math.round(n * 1000) / 1000;

const mapEmbeddingsError = (statusCode, rawBody) => {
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
      'Sarvam Embeddings authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Embeddings rate limit reached. Please wait and try again.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'SARVAM_REQUEST_REJECTED',
      detail
        ? `EmbeddingGemma 2 rejected the request: ${detail}`
        : 'EmbeddingGemma 2 rejected the embeddings request.'
    );
  }
  return createHttpError(
    502,
    'SARVAM_EMBEDDINGS_ERROR',
    detail
      ? `EmbeddingGemma 2 returned an error: ${detail}`
      : `EmbeddingGemma 2 returned an error (HTTP ${statusCode}).`
  );
};

/**
 * Calls OpenAI-compatible Sarvam Token Factory embeddings API (POST /v2/embeddings).
 * Model: embeddinggemma-2
 */
export const generateEmbeddingsFromSarvam = async (texts, fetchImpl = fetch) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }

  const inputs = texts.map(normalizeTextForEmbedding).filter(Boolean);
  if (inputs.length === 0) {
    throw createHttpError(400, 'EMPTY_INPUT', 'At least one non-empty text is required for embeddings.');
  }
  if (inputs.length > MAX_BATCH_SIZE) {
    throw createHttpError(400, 'BATCH_TOO_LARGE', `Maximum ${MAX_BATCH_SIZE} texts per embeddings request.`);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.sarvamEmbeddingsTimeoutMs
  );

  let response;
  try {
    response = await fetchImpl(env.sarvamEmbeddingsApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model: env.sarvamEmbeddingsModel,
        input: inputs,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'EmbeddingGemma 2 request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Token Factory embeddings service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapEmbeddingsError(response.status, rawBody);
  }

  let envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_EMBEDDING_RESPONSE',
      'EmbeddingGemma 2 returned an invalid JSON response.'
    );
  }

  const data = envelope?.data;
  if (!Array.isArray(data) || data.length !== inputs.length) {
    throw createHttpError(
      502,
      'INVALID_EMBEDDING_RESPONSE',
      'EmbeddingGemma 2 returned an unexpected number of embedding vectors.'
    );
  }

  const sorted = [...data].sort((a, b) => (a?.index ?? 0) - (b?.index ?? 0));
  return sorted.map((item) => normalizeVector(item?.embedding));
};

/**
 * Deduplicates texts against Neon PostgreSQL TextEmbedding cache (Float[])
 * so identical skills/requirements/questions are never re-embedded unnecessarily.
 */
export const getOrCreateEmbeddings = async (
  rawTexts,
  { fetchImpl = fetch, db = prisma, model = env.sarvamEmbeddingsModel } = {}
) => {
  const uniqueMap = new Map(); // hash -> normalizedText
  for (const t of rawTexts) {
    const clean = normalizeTextForEmbedding(t);
    if (!clean) continue;
    const hash = hashNormalizedText(clean);
    if (!uniqueMap.has(hash)) uniqueMap.set(hash, clean);
  }

  const hashes = Array.from(uniqueMap.keys());
  const resultMap = new Map(); // lowerNormalizedText -> vector
  if (hashes.length === 0) return resultMap;

  const cachedRows = await db.textEmbedding.findMany({
    where: { model, textHash: { in: hashes } },
    select: { textHash: true, vector: true },
  });

  const cachedByHash = new Map(cachedRows.map((r) => [r.textHash, r.vector]));
  const missingEntries = [];

  for (const [hash, text] of uniqueMap.entries()) {
    if (cachedByHash.has(hash)) {
      resultMap.set(text.toLowerCase(), cachedByHash.get(hash));
    } else {
      missingEntries.push({ hash, text });
    }
  }

  for (let i = 0; i < missingEntries.length; i += MAX_BATCH_SIZE) {
    const chunk = missingEntries.slice(i, i + MAX_BATCH_SIZE);
    const vectors = await generateEmbeddingsFromSarvam(
      chunk.map((c) => c.text),
      fetchImpl
    );

    const rowsToInsert = chunk.map((entry, idx) => ({
      model,
      textHash: entry.hash,
      text: entry.text,
      dimensions: vectors[idx].length,
      vector: vectors[idx],
    }));

    try {
      await db.textEmbedding.createMany({
        data: rowsToInsert,
        skipDuplicates: true,
      });
    } catch {
      // Cache write failure is non-fatal; still return freshly computed vectors
    }

    chunk.forEach((entry, idx) => {
      resultMap.set(entry.text.toLowerCase(), vectors[idx]);
    });
  }

  return resultMap;
};

/**
 * Splits a job description into concise requirement phrases for semantic matching.
 */
export const extractRequirementPhrases = (jobDescription) => {
  if (typeof jobDescription !== 'string') return [];
  const rawParts = jobDescription
    .split(/[\n\r;•·]+/)
    .flatMap((line) => line.split(/\s*,\s*/))
    .map((s) =>
      s
        .replace(/^[-*\d.)\s]+/, '')
        .trim()
        .slice(0, 200)
    )
    .filter((s) => s.length >= 2 && s.length <= 180);

  const seen = new Set();
  const out = [];
  for (const p of rawParts) {
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= 30) break;
  }
  return out;
};

/**
 * Pure semantic matching calculation over pre-normalized embeddings.
 * Reminder: semantic similarity indicates phrasing overlap, NOT proof of competence.
 */
export const computeSkillMatch = ({
  candidateSkills = [],
  requirements = [],
  questions = [],
  embeddingsMap,
}) => {
  const matchedSkills = [];
  const partiallyMatchedSkills = [];
  const missingRequirements = [];

  for (const reqText of requirements) {
    const reqVec = embeddingsMap.get(normalizeTextForEmbedding(reqText).toLowerCase());
    if (!reqVec) continue;

    let bestSkill = null;
    let bestSim = -1;
    for (const skill of candidateSkills) {
      const skillVec = embeddingsMap.get(normalizeTextForEmbedding(skill).toLowerCase());
      if (!skillVec) continue;
      const sim = cosineSimilarity(reqVec, skillVec);
      if (sim > bestSim) {
        bestSim = sim;
        bestSkill = skill;
      }
    }

    const score = bestSim > 0 ? round3(bestSim) : 0;
    if (score >= MATCH_THRESHOLDS.matched && bestSkill) {
      matchedSkills.push({
        requirement: reqText,
        matchedWith: bestSkill,
        similarity: score,
        explanation: 'Strong semantic overlap between your listed skill and this requirement.',
      });
    } else if (score >= MATCH_THRESHOLDS.partial && bestSkill) {
      partiallyMatchedSkills.push({
        requirement: reqText,
        matchedWith: bestSkill,
        similarity: score,
        explanation: 'Related skill found; consider highlighting direct experience with this specific area.',
      });
    } else {
      missingRequirements.push({
        requirement: reqText,
        bestRelatedSkill: bestSkill,
        similarity: score,
        explanation: 'No closely matching skill found in your resume text.',
      });
    }
  }

  const practiceTopics = Array.from(
    new Set([
      ...missingRequirements.slice(0, 5).map((m) => m.requirement),
      ...partiallyMatchedSkills.slice(0, 3).map((p) => p.requirement),
    ])
  ).slice(0, 6);

  const questionRelevance = [];
  for (const qText of questions) {
    const qVec = embeddingsMap.get(normalizeTextForEmbedding(qText).toLowerCase());
    if (!qVec) continue;
    let bestSkill = null;
    let bestSim = -1;
    for (const skill of candidateSkills) {
      const skillVec = embeddingsMap.get(normalizeTextForEmbedding(skill).toLowerCase());
      if (!skillVec) continue;
      const sim = cosineSimilarity(qVec, skillVec);
      if (sim > bestSim) {
        bestSim = sim;
        bestSkill = skill;
      }
    }
    questionRelevance.push({
      question: qText,
      closestSkill: bestSkill,
      similarity: bestSim > 0 ? round3(bestSim) : 0,
    });
  }

  return {
    matchedSkills,
    partiallyMatchedSkills,
    missingRequirements,
    practiceTopics,
    questionRelevance,
  };
};
