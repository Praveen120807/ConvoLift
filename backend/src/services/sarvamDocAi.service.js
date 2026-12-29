import AdmZip from 'adm-zip';
import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

const MAX_RESUME_TEXT_LENGTH = 16000;
const MAX_JOB_DESCRIPTION_LENGTH = 6000;

const RESUME_EXTRACTION_SYSTEM_PROMPT = `You are a precise resume parser. Convert the provided resume text (extracted by Sarvam Document AI) into compact valid JSON ONLY (no markdown fences, no commentary).
If a field is missing in the resume, return null (for candidateName/rawSummary) or [] (for arrays). Do NOT invent facts.

SCHEMA:
{
  "candidateName": string | null,
  "education": [{ "degree": "", "institution": "", "year": "", "details": "" }],
  "technicalSkills": [""],
  "programmingLanguages": [""],
  "projects": [{ "name": "", "technologies": [""], "description": "" }],
  "internships": [{ "role": "", "company": "", "duration": "", "highlights": [""] }],
  "experience": [{ "role": "", "company": "", "duration": "", "highlights": [""] }],
  "certifications": [""],
  "rawSummary": "Concise 2-sentence factual summary of the candidate profile."
}`;

const QUESTION_GENERATION_SYSTEM_PROMPT = `You are an expert technical and HR interviewer. Generate personalized, practical interview questions based strictly on the candidate's resume data and optional job description.
Output ONLY compact valid JSON (no markdown fences, no prose). Provide exactly 3 tailored questions per category.

SCHEMA:
{
  "Introduction": ["", "", ""],
  "Technical": ["", "", ""],
  "Behavioural": ["", "", ""],
  "HR": ["", "", ""]
}`;

const requireSarvamKey = () => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
    );
  }
  return apiKey;
};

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

const safeString = (val, maxLen = 500) => {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
};

const safeStringArray = (val, maxItems = 40, maxLen = 200) => {
  if (!Array.isArray(val)) return [];
  const seen = new Set();
  const out = [];
  for (const item of val) {
    const s = safeString(item, maxLen);
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
};

const normalizeEducation = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((i) => i && typeof i === 'object')
    .slice(0, 15)
    .map((i) => ({
      degree: safeString(i.degree, 200),
      institution: safeString(i.institution, 200),
      year: safeString(i.year, 60),
      details: safeString(i.details, 300),
    }))
    .filter((i) => i.degree || i.institution);
};

const normalizeProjects = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((i) => i && typeof i === 'object')
    .slice(0, 20)
    .map((i) => ({
      name: safeString(i.name, 200),
      technologies: safeStringArray(i.technologies, 15, 60),
      description: safeString(i.description, 600),
    }))
    .filter((i) => i.name || i.description);
};

const normalizeRoles = (items) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((i) => i && typeof i === 'object')
    .slice(0, 20)
    .map((i) => ({
      role: safeString(i.role, 200),
      company: safeString(i.company, 200),
      duration: safeString(i.duration, 100),
      highlights: safeStringArray(i.highlights, 8, 300),
    }))
    .filter((i) => i.role || i.company);
};

export const validateAndNormalizeResumeData = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw createHttpError(
      502,
      'INVALID_RESUME_EXTRACTION',
      'Could not normalize extracted resume structure.'
    );
  }

  const candidateName = safeString(raw.candidateName, 255) || null;
  const rawSummary = safeString(raw.rawSummary, 1000) || null;

  return {
    candidateName,
    education: normalizeEducation(raw.education),
    technicalSkills: safeStringArray(raw.technicalSkills, 50, 100),
    programmingLanguages: safeStringArray(raw.programmingLanguages, 30, 80),
    projects: normalizeProjects(raw.projects),
    internships: normalizeRoles(raw.internships),
    experience: normalizeRoles(raw.experience),
    certifications: safeStringArray(raw.certifications, 30, 200),
    rawSummary,
  };
};

const validateQuestionsOutput = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw createHttpError(
      502,
      'INVALID_QUESTIONS_RESPONSE',
      'Sarvam 105B returned an invalid interview questions structure.'
    );
  }

  const result = {
    Introduction: safeStringArray(raw.Introduction, 5, 350),
    Technical: safeStringArray(raw.Technical, 5, 350),
    Behavioural: safeStringArray(raw.Behavioural, 5, 350),
    HR: safeStringArray(raw.HR, 5, 350),
  };

  const total =
    result.Introduction.length +
    result.Technical.length +
    result.Behavioural.length +
    result.HR.length;

  if (total === 0) {
    throw createHttpError(
      502,
      'INVALID_QUESTIONS_RESPONSE',
      'Sarvam 105B returned no personalized interview questions.'
    );
  }

  return result;
};

const mapDocAiError = (statusCode, fallbackMessage) => {
  if (statusCode === 401 || statusCode === 403) {
    return createHttpError(
      401,
      'INVALID_API_KEY',
      'Sarvam Document AI authentication failed. Verify SARVAM_API_KEY.'
    );
  }
  if (statusCode === 429) {
    return createHttpError(
      429,
      'SARVAM_RATE_LIMITED',
      'Sarvam Document AI rate limit reached. Please wait and retry.'
    );
  }
  if (statusCode === 400 || statusCode === 422) {
    return createHttpError(
      400,
      'DOC_AI_REJECTED',
      fallbackMessage || 'Sarvam Document AI rejected the PDF document.'
    );
  }
  return createHttpError(
    502,
    'DOC_AI_API_ERROR',
    fallbackMessage || `Sarvam Document AI returned an error (HTTP ${statusCode}).`
  );
};

const fetchWithTimeout = async (url, options, timeoutMs, fetchImpl = fetch) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(
        504,
        'SARVAM_TIMEOUT',
        'Sarvam Document AI request timed out. Please try again.'
      );
    }
    throw createHttpError(
      503,
      'SARVAM_NETWORK_ERROR',
      'Could not reach Sarvam Document AI service.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

/**
 * Step 1: Submit PDF to Sarvam Document AI (/doc-ai/v1/job/parse)
 */
export const submitResumeParseJob = async (
  { buffer, fileName, mimeType = 'application/pdf' },
  fetchImpl = fetch
) => {
  const apiKey = requireSarvamKey();
  const url = `${env.sarvamDocAiBaseUrl}/job/parse`;

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), fileName);
  form.append('language', 'en-IN');
  form.append('output_format', 'md');

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: form,
    },
    env.sarvamDocAiTimeoutMs,
    fetchImpl
  );

  const rawText = await response.text();
  if (!response.ok) {
    throw mapDocAiError(response.status);
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw createHttpError(
      502,
      'DOC_AI_INVALID_RESPONSE',
      'Sarvam Document AI returned an invalid job creation response.'
    );
  }

  const jobId = data?.job_id || data?.jobId;
  if (!jobId || typeof jobId !== 'string') {
    throw createHttpError(
      502,
      'DOC_AI_INVALID_RESPONSE',
      'Sarvam Document AI response did not include a job_id.'
    );
  }

  return {
    jobId,
    status: String(data?.status || 'pending').toLowerCase(),
    runId: typeof data?.run_id === 'string' ? data.run_id : null,
  };
};

/**
 * Step 2: Poll Document AI job status (/doc-ai/v1/job/{job_id}/status)
 */
export const getDocAiJobStatus = async (jobId, fetchImpl = fetch) => {
  const apiKey = requireSarvamKey();
  const url = `${env.sarvamDocAiBaseUrl}/job/${encodeURIComponent(jobId)}/status`;

  const response = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
    },
    env.sarvamDocAiTimeoutMs,
    fetchImpl
  );

  const rawText = await response.text();
  if (!response.ok) {
    throw mapDocAiError(response.status);
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw createHttpError(
      502,
      'DOC_AI_INVALID_RESPONSE',
      'Sarvam Document AI returned an invalid status response.'
    );
  }

  const rawState = String(data?.status || data?.job_state || 'pending').toLowerCase();
  return {
    jobId,
    status: rawState,
    isCompleted: rawState === 'completed' || rawState === 'partially_completed',
    isFailed: rawState === 'failed' || rawState === 'rejected',
  };
};

/**
 * Step 3: Download Document AI output via presigned URL & extract markdown/text
 * Never logs extracted resume contents.
 */
export const fetchDocAiResultText = async (jobId, fetchImpl = fetch) => {
  const apiKey = requireSarvamKey();
  const url = `${env.sarvamDocAiBaseUrl}/job/${encodeURIComponent(jobId)}/download-url`;

  const metaResponse = await fetchWithTimeout(
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
    },
    env.sarvamDocAiTimeoutMs,
    fetchImpl
  );

  const metaText = await metaResponse.text();
  if (!metaResponse.ok) {
    throw mapDocAiError(metaResponse.status);
  }

  let meta;
  try {
    meta = JSON.parse(metaText);
  } catch {
    throw createHttpError(
      502,
      'DOC_AI_INVALID_RESPONSE',
      'Sarvam Document AI returned an invalid download-url payload.'
    );
  }

  const downloadUrl = meta?.url;
  if (!downloadUrl || typeof downloadUrl !== 'string') {
    throw createHttpError(
      502,
      'DOC_AI_INVALID_RESPONSE',
      'Sarvam Document AI did not provide a download URL.'
    );
  }

  const fileResponse = await fetchWithTimeout(
    downloadUrl,
    {
      method: typeof meta?.method === 'string' ? meta.method : 'GET',
      headers: meta?.headers && typeof meta.headers === 'object' ? meta.headers : {},
    },
    env.sarvamDocAiTimeoutMs,
    fetchImpl
  );

  if (!fileResponse.ok) {
    throw createHttpError(
      502,
      'DOC_AI_DOWNLOAD_FAILED',
      'Failed to download extracted resume results from Sarvam Document AI.'
    );
  }

  const contentType = (fileResponse.headers.get('content-type') || '').toLowerCase();
  const buffer = Buffer.from(await fileResponse.arrayBuffer());

  // Handle ZIP archive returned by Document AI parse jobs
  const isZip =
    contentType.includes('zip') ||
    (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b);

  let extractedText = '';
  if (isZip) {
    try {
      const zip = new AdmZip(buffer);
      const entries = zip.getEntries();
      const textEntries = entries
        .filter((e) => !e.isDirectory && /\.(md|txt)$/i.test(e.entryName))
        .sort((a, b) => a.entryName.localeCompare(b.entryName));

      if (textEntries.length > 0) {
        extractedText = textEntries.map((e) => e.getData().toString('utf8')).join('\n\n');
      } else {
        const jsonEntry = entries.find(
          (e) =>
            !e.isDirectory &&
            /\.json$/i.test(e.entryName) &&
            !e.entryName.toLowerCase().includes('manifest')
        );
        if (jsonEntry) {
          extractedText = jsonEntry.getData().toString('utf8');
        }
      }
    } catch {
      throw createHttpError(
        502,
        'DOC_AI_EXTRACT_FAILED',
        'Could not unpack the Document AI output archive.'
      );
    }
  } else {
    extractedText = buffer.toString('utf8');
  }

  const trimmed = extractedText.trim();
  if (!trimmed) {
    throw createHttpError(
      422,
      'EMPTY_RESUME_CONTENT',
      'No readable text could be extracted from the uploaded PDF resume.'
    );
  }

  return trimmed.slice(0, MAX_RESUME_TEXT_LENGTH);
};

const callSarvamJson = async ({ systemPrompt, userPrompt }, fetchImpl = fetch) => {
  const apiKey = requireSarvamKey();
  const response = await fetchWithTimeout(
    env.sarvamChatApiUrl,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model: env.sarvamAnalysisModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.2,
        max_tokens: 8192,
        stream: false,
      }),
    },
    env.sarvamAnalysisTimeoutMs,
    fetchImpl
  );

  const rawBody = await response.text();
  if (!response.ok) {
    throw mapDocAiError(response.status);
  }

  let envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(
      502,
      'INVALID_AI_RESPONSE',
      'Sarvam 105B returned an invalid JSON envelope.'
    );
  }

  const content = envelope?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw createHttpError(
      502,
      'INVALID_AI_RESPONSE',
      'Sarvam 105B returned an empty response.'
    );
  }

  try {
    return JSON.parse(extractJsonString(content));
  } catch {
    throw createHttpError(
      502,
      'INVALID_AI_RESPONSE',
      'Sarvam 105B returned malformed JSON.'
    );
  }
};

/**
 * Step 4: Structure raw Document AI Markdown into typed resume JSON using Sarvam 105B
 */
export const extractStructuredResumeFromText = async (resumeText, fetchImpl = fetch) => {
  const parsed = await callSarvamJson(
    {
      systemPrompt: RESUME_EXTRACTION_SYSTEM_PROMPT,
      userPrompt: `Resume text extracted by Sarvam Document AI:\n\n${resumeText}`,
    },
    fetchImpl
  );

  return validateAndNormalizeResumeData(parsed);
};

/**
 * Step 5: Generate personalized interview questions using existing Sarvam 105B integration
 */
export const generatePersonalizedQuestionsWithSarvam = async (
  { resumeData, jobDescription = '' },
  fetchImpl = fetch
) => {
  const jd = typeof jobDescription === 'string' ? jobDescription.trim().slice(0, MAX_JOB_DESCRIPTION_LENGTH) : '';

  const resumeContext = JSON.stringify({
    candidateName: resumeData.candidateName,
    education: resumeData.education,
    technicalSkills: resumeData.technicalSkills,
    programmingLanguages: resumeData.programmingLanguages,
    projects: resumeData.projects,
    internships: resumeData.internships,
    experience: resumeData.experience,
    certifications: resumeData.certifications,
    summary: resumeData.rawSummary,
  });

  const userPrompt = jd
    ? `Candidate Resume:\n${resumeContext}\n\nTarget Job Description:\n${jd}\n\nGenerate 3 tailored questions for each category: Introduction, Technical, Behavioural, HR.`
    : `Candidate Resume:\n${resumeContext}\n\nGenerate 3 tailored questions for each category: Introduction, Technical, Behavioural, HR.`;

  const parsed = await callSarvamJson(
    {
      systemPrompt: QUESTION_GENERATION_SYSTEM_PROMPT,
      userPrompt,
    },
    fetchImpl
  );

  return {
    jobDescription: jd || null,
    questions: validateQuestionsOutput(parsed),
  };
};
