import { env } from '../config/env.js';
import { createHttpError } from '../utils/validation.util.js';

export const TEST_LANGUAGES = [
  'en-IN',
  'hi-IN',
  'te-IN',
  'ta-IN',
  'kn-IN',
  'ml-IN',
  'bn-IN',
  'gu-IN',
  'mr-IN',
  'pa-IN',
  'od-IN',
];
export const TEST_PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced'];
export const TEST_CATEGORIES = [
  'General Communication',
  'HR Interview',
  'Technical Interview',
  'Professional Communication',
  'Behavioural Interview',
];
export const TEST_DURATIONS = new Map([
  ['Screening Interview', 20],
  ['Standard Interview', 30],
  ['Technical Interview', 45],
  ['Comprehensive Interview', 60],
]);
export const TEST_PERSONALITIES = [
  'Professional HR',
  'Friendly Interviewer',
  'Strict Interviewer',
];

const PERSONALITY_PROMPTS = {
  'Professional HR':
    'Formal, structured, calm, and polished. Keep tone courteous and businesslike.',
  'Friendly Interviewer':
    'Warm, conversational, and encouraging while staying genuinely professional and focused.',
  'Strict Interviewer':
    'Direct, challenging, concise, and probing. Push for concrete specifics without being rude.',
};

const LANGUAGE_LABELS = {
  'en-IN': 'English',
  'hi-IN': 'Hindi (हिन्दी)',
  'te-IN': 'Telugu (తెలుగు)',
  'ta-IN': 'Tamil (தமிழ்)',
  'kn-IN': 'Kannada (ಕನ್ನಡ)',
  'ml-IN': 'Malayalam (മലയാളം)',
  'bn-IN': 'Bengali (বাংলা)',
  'gu-IN': 'Gujarati (ગુજરાતી)',
  'mr-IN': 'Marathi (मराठी)',
  'pa-IN': 'Punjabi (ਪੰਜਾਬੀ)',
  'od-IN': 'Odia (ଓଡ଼ିଆ)',
};

const extractJson = (raw) => {
  const trimmed = String(raw || '').trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) return fenced[1].trim();
  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first !== -1 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
};

const callSarvam105B = async ({ systemPrompt, userPrompt, maxTokens = 2048 }, fetchImpl = fetch) => {
  const apiKey = env.sarvamApiKey;
  if (!apiKey) {
    throw createHttpError(
      500,
      'MISSING_API_KEY',
      'SARVAM_API_KEY is not configured on the backend.'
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
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.25,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createHttpError(504, 'SARVAM_TIMEOUT', 'Sarvam 105B request timed out.');
    }
    throw createHttpError(503, 'SARVAM_NETWORK_ERROR', 'Could not reach Sarvam 105B service.');
  } finally {
    clearTimeout(timeoutId);
  }

  const rawBody = await response.text();
  if (!response.ok) {
    let detail = null;
    try {
      const p = JSON.parse(rawBody);
      detail = p?.error?.message || p?.message || null;
    } catch {
      // ignore non-JSON
    }
    throw createHttpError(
      response.status === 429 ? 429 : 502,
      'SARVAM_API_ERROR',
      detail ? `Sarvam 105B error: ${detail}` : `Sarvam 105B returned HTTP ${response.status}.`
    );
  }

  let parsedEnvelope;
  try {
    parsedEnvelope = JSON.parse(rawBody);
  } catch {
    throw createHttpError(502, 'INVALID_AI_RESPONSE', 'Sarvam 105B returned invalid JSON.');
  }

  const content = parsedEnvelope?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw createHttpError(502, 'INVALID_AI_RESPONSE', 'Sarvam 105B returned an empty response.');
  }

  try {
    return JSON.parse(extractJson(content));
  } catch {
    throw createHttpError(502, 'INVALID_AI_RESPONSE', 'Sarvam 105B response could not be parsed as JSON.');
  }
};

export const generateOpeningTurnWithSarvam = async (
  { language, proficiency, category, personality, durationMinutes },
  fetchImpl = fetch
) => {
  const langName = LANGUAGE_LABELS[language] || 'English';
  const styleDesc = PERSONALITY_PROMPTS[personality] || PERSONALITY_PROMPTS['Professional HR'];

  const systemPrompt = `You are a realistic human-style AI interviewer conducting a formal ${durationMinutes}-minute ${category} interview assessment in ${langName} at ${proficiency} proficiency level.
Personality: ${styleDesc}
Speech & Language Rules:
- Write EVERYTHING in natural, spoken ${langName} using its native script (for Indic languages; never romanize Indic words). Technical English terms may appear naturally where appropriate.
- Use clean punctuation and natural sentence rhythm for spoken audio delivery (no lists, markdown, or abbreviations).
- Do not switch randomly to English unless English is the selected language.
Output ONLY valid compact JSON matching:
{"introduction":"1-2 natural spoken sentences introducing yourself and the interview format without any hints or coaching","question":"1 clear, spoken opening interview question appropriate for ${category} and ${proficiency}"}`;

  const userPrompt = `Language: ${langName} (${language})
Category: ${category}
Proficiency: ${proficiency}
Personality: ${personality}
Duration: ${durationMinutes} minutes

Generate the spoken interviewer introduction and opening question in ${langName}.`;

  const parsed = await callSarvam105B({ systemPrompt, userPrompt, maxTokens: 2500 }, fetchImpl);
  const introduction = typeof parsed?.introduction === 'string' ? parsed.introduction.trim() : '';
  const question = typeof parsed?.question === 'string' ? parsed.question.trim() : '';
  if (!question) {
    throw createHttpError(502, 'INVALID_AI_RESPONSE', 'AI interviewer did not return an opening question.');
  }

  return {
    introduction,
    question,
    spokenPrompt: introduction ? `${introduction} ${question}` : question,
  };
};

export const generateNextTurnWithSarvam = async (
  { assessment, turns, remainingSeconds, forceConclude = false },
  fetchImpl = fetch
) => {
  const langName = LANGUAGE_LABELS[assessment.language] || 'English';
  const styleDesc =
    PERSONALITY_PROMPTS[assessment.personality] || PERSONALITY_PROMPTS['Professional HR'];

  const transcriptHistory = turns
    .map(
      (t, i) =>
        `Turn ${i + 1}:\nInterviewer: ${t.interviewerQuestion}\nCandidate: ${t.candidateTranscript || '[No spoken words detected]'}`
    )
    .join('\n\n');

  if (forceConclude || remainingSeconds <= 45) {
    const systemPrompt = `You are concluding a formal ${assessment.category} interview assessment in ${langName}.
Personality: ${styleDesc}
Output ONLY valid compact JSON:
{"action":"CONCLUDE","closingStatement":"2 warm, professional spoken sentences thanking the candidate and closing the assessment without giving scores or feedback."}`;

    const parsed = await callSarvam105B(
      {
        systemPrompt,
        userPrompt: `Conversation so far:\n${transcriptHistory}\n\nTime has concluded. Deliver a professional closing statement in ${langName}.`,
        maxTokens: 1500,
      },
      fetchImpl
    );
    const closingStatement =
      typeof parsed?.closingStatement === 'string' && parsed.closingStatement.trim()
        ? parsed.closingStatement.trim()
        : 'Thank you for completing this interview assessment. Your responses have been recorded and your detailed evaluation report is now being prepared.';
    return { action: 'CONCLUDE', closingStatement };
  }

  const systemPrompt = `You are a realistic human-style AI interviewer conducting a formal ${assessment.category} assessment in ${langName} (${assessment.proficiency} level).
Personality: ${styleDesc}
Rules:
- Conduct the ENTIRE turn in natural spoken ${langName} using its native script (technical English terms allowed naturally). Never switch randomly to English.
- Reference specific points from the candidate's latest answer or probe vague/incomplete parts.
- NEVER repeat a previously asked question.
- NEVER give hints, corrections, scores, or coaching feedback during the interview.
- Keep spoken turns concise, clear, and naturally punctuated for spoken TTS delivery (1-2 sentences).
- Remaining interview time: ${Math.max(1, Math.round(remainingSeconds / 60))} minute(s).
Output ONLY valid compact JSON:
{"action":"ASK_NEXT","acknowledgement":"brief 1-sentence natural transition referencing their answer (no coaching)","question":"the next contextual interview question in ${langName}"}`;

  const parsed = await callSarvam105B(
    {
      systemPrompt,
      userPrompt: `Conversation history:\n${transcriptHistory}\n\nGenerate the next contextual follow-up or topic transition in ${langName}.`,
      maxTokens: 2500,
    },
    fetchImpl
  );

  const acknowledgement =
    typeof parsed?.acknowledgement === 'string' ? parsed.acknowledgement.trim() : '';
  const question = typeof parsed?.question === 'string' ? parsed.question.trim() : '';
  if (!question) {
    throw createHttpError(502, 'INVALID_AI_RESPONSE', 'AI interviewer did not return the next question.');
  }

  return {
    action: 'ASK_NEXT',
    acknowledgement,
    question,
    spokenPrompt: acknowledgement ? `${acknowledgement} ${question}` : question,
  };
};

const clampScore = (val) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
};

const strArr = (val, max = 6) =>
  Array.isArray(val)
    ? val.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean).slice(0, max)
    : [];

export const evaluateTestAssessmentWithSarvam = async (
  { assessment, turns },
  fetchImpl = fetch
) => {
  const answeredTurns = turns.filter(
    (t) => typeof t.candidateTranscript === 'string' && t.candidateTranscript.trim().length > 0
  );

  if (answeredTurns.length === 0) {
    return {
      overallScore: 0,
      assessedProficiency: assessment.proficiency,
      skillScores: {
        fluency: { score: 0, explanation: 'No spoken answers were recorded during this assessment.' },
        grammar: { score: 0, explanation: 'Insufficient transcript evidence to assess grammar.' },
        vocabulary: { score: 0, explanation: 'Insufficient transcript evidence to assess vocabulary.' },
        pronunciation: { score: 0, explanation: 'No audio responses available for pronunciation review.' },
        clarity: { score: 0, explanation: 'No spoken responses recorded.' },
        relevance: { score: 0, explanation: 'No answers provided.' },
        structure: { score: 0, explanation: 'No answers provided.' },
        listening: { score: 0, explanation: 'No answers provided.' },
        followUp: { score: 0, explanation: 'No follow-up responses provided.' },
      },
      strongestResponses: [],
      weakestResponses: [],
      grammarMistakes: [],
      vocabularySuggestions: [],
      pronunciationObservations: ['No spoken audio was captured during this test session.'],
      communicationWeaknesses: ['No candidate answers were transcribed.'],
      structureImprovements: ['Ensure microphone access is working and answer each prompt aloud.'],
      recommendations: ['Check microphone input and re-attempt the assessment.'],
      summaryMessage: 'No spoken responses were recorded, so a full communication score could not be generated.',
    };
  }

  const evidenceText = turns
    .map((t, idx) => {
      const m = t.speechMetrics && typeof t.speechMetrics === 'object' ? t.speechMetrics : null;
      const metricsLine = m
        ? `[Audio metrics: total=${m.totalDurationSeconds ?? t.audioDurationSeconds ?? 0}s, activeSpeech=${m.activeSpeechSeconds ?? 0}s, pauses=${m.pauseCount ?? 0}, wpm=${m.wpm ?? 0}]`
        : `[Audio duration: ${t.audioDurationSeconds ?? 0}s]`;
      return `Turn ${idx + 1}:
Interviewer: ${t.interviewerQuestion}
Candidate (${t.detectedLanguage || assessment.language}): ${t.candidateTranscript || '[No response]'}
${metricsLine}`;
    })
    .join('\n\n');

  const systemPrompt = `You are an expert communication assessor evaluating a completed live interview (${assessment.category}, target proficiency: ${assessment.proficiency}, language: ${assessment.language}).
FAIRNESS & EVIDENCE RULES:
- Base every score strictly on transcript evidence and the supplied audio-timing metrics (activeSpeechSeconds, pauseCount, wpm).
- NEVER claim to measure emotion, nervousness, confidence, or personality as objective facts.
- For pronunciation: explicitly base observations ONLY on transcription clarity/word-recognition consistency and clearly note where acoustic phoneme analysis is unavailable from text alone.
- Output ONLY valid compact JSON matching this exact schema:
{"overallScore":0,"assessedProficiency":"Beginner|Intermediate|Advanced","summaryMessage":"","skillScores":{"fluency":{"score":0,"explanation":""},"grammar":{"score":0,"explanation":""},"vocabulary":{"score":0,"explanation":""},"pronunciation":{"score":0,"explanation":""},"clarity":{"score":0,"explanation":""},"relevance":{"score":0,"explanation":""},"structure":{"score":0,"explanation":""},"listening":{"score":0,"explanation":""},"followUp":{"score":0,"explanation":""}},"strongestResponses":[{"turn":1,"quote":"","reason":""}],"weakestResponses":[{"turn":1,"quote":"","reason":""}],"grammarMistakes":[{"original":"","corrected":"","explanation":""}],"vocabularySuggestions":[{"original":"","suggestion":"","reason":""}],"pronunciationObservations":[""],"communicationWeaknesses":[""],"structureImprovements":[""],"recommendations":[""]}`;

  const parsed = await callSarvam105B(
    {
      systemPrompt,
      userPrompt: `Full Interview Evidence:\n\n${evidenceText}`,
      maxTokens: 8192,
    },
    fetchImpl
  );

  const dims = [
    'fluency',
    'grammar',
    'vocabulary',
    'pronunciation',
    'clarity',
    'relevance',
    'structure',
    'listening',
    'followUp',
  ];
  const skillScores = {};
  for (const d of dims) {
    const raw = parsed?.skillScores?.[d];
    skillScores[d] = {
      score: clampScore(raw?.score),
      explanation:
        typeof raw?.explanation === 'string' && raw.explanation.trim()
          ? raw.explanation.trim()
          : 'Evaluated from recorded interview turns.',
    };
  }

  return {
    overallScore: clampScore(parsed?.overallScore),
    assessedProficiency: TEST_PROFICIENCIES.includes(parsed?.assessedProficiency)
      ? parsed.assessedProficiency
      : assessment.proficiency,
    summaryMessage:
      typeof parsed?.summaryMessage === 'string' ? parsed.summaryMessage.trim() : '',
    skillScores,
    strongestResponses: Array.isArray(parsed?.strongestResponses)
      ? parsed.strongestResponses.slice(0, 3)
      : [],
    weakestResponses: Array.isArray(parsed?.weakestResponses)
      ? parsed.weakestResponses.slice(0, 3)
      : [],
    grammarMistakes: Array.isArray(parsed?.grammarMistakes)
      ? parsed.grammarMistakes.slice(0, 6)
      : [],
    vocabularySuggestions: Array.isArray(parsed?.vocabularySuggestions)
      ? parsed.vocabularySuggestions.slice(0, 6)
      : [],
    pronunciationObservations: strArr(parsed?.pronunciationObservations, 4),
    communicationWeaknesses: strArr(parsed?.communicationWeaknesses, 5),
    structureImprovements: strArr(parsed?.structureImprovements, 5),
    recommendations: strArr(parsed?.recommendations, 6),
  };
};
