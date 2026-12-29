import { extractFillerWords } from './fillerWords.util.js';

/**
 * Rule-based grammar & sentence construction pattern matchers.
 * Only groups corrections sharing a genuine linguistic rule — never unrelated
 * text merely sharing a common word.
 */
const GRAMMAR_RULES = [
  {
    id: 'grammar:subject-verb',
    category: 'Grammar',
    label: 'Subject-verb agreement',
    regex: /\b(subject[\s-]verb|singular verb|plural verb|verb agreement|agrees with the subject)\b/i,
  },
  {
    id: 'grammar:tense',
    category: 'Grammar',
    label: 'Verb tense consistency',
    regex: /\b(past tense|present tense|future tense|tense|past participle|verb form|simple past|present perfect|continuous tense)\b/i,
  },
  {
    id: 'grammar:articles',
    category: 'Grammar',
    label: 'Article usage (a / an / the)',
    regex: /\b(article|articles|definite article|indefinite article|missing ["']?(a|an|the)["']?|use ["']?(a|an|the)["']?)\b/i,
  },
  {
    id: 'grammar:prepositions',
    category: 'Grammar',
    label: 'Preposition usage',
    regex: /\b(preposition|prepositions)\b/i,
  },
  {
    id: 'grammar:plural-singular',
    category: 'Grammar',
    label: 'Singular / plural noun form',
    regex: /\b(plural form|singular form|countable|uncountable|pluralize|plural noun|singular noun)\b/i,
  },
  {
    id: 'grammar:fragment-runon',
    category: 'Sentence Construction',
    label: 'Sentence fragments or run-on sentences',
    regex: /\b(fragment|run-on|run on|comma splice|incomplete sentence|break into two sentences|shorter sentences)\b/i,
  },
  {
    id: 'grammar:word-order',
    category: 'Sentence Construction',
    label: 'Word order and phrasing clarity',
    regex: /\b(word order|awkward phrasing|sentence structure|syntax|rephrase|unnatural phrasing)\b/i,
  },
  {
    id: 'grammar:pronoun',
    category: 'Grammar',
    label: 'Pronoun usage and agreement',
    regex: /\b(pronoun|pronouns|antecedent)\b/i,
  },
];

const normalizePhraseKey = (raw) =>
  String(raw || '')
    .toLowerCase()
    .replace(/[“”"'.,!?;:()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const classifyGrammarRule = (correction) => {
  const explanation = String(correction?.explanation || '');
  for (const rule of GRAMMAR_RULES) {
    if (rule.regex.test(explanation)) {
      return rule;
    }
  }
  return null;
};

/**
 * Computes recurring mistakes strictly across distinct persisted interview sessions.
 * A pattern qualifies as recurring ONLY when it appears in >= 2 distinct sessions.
 */
export const detectRecurringMistakes = (sessions = []) => {
  // Sort oldest -> newest for trend comparison
  const ordered = [...sessions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const totalSessionsAnalyzed = ordered.length;
  const hasSufficientHistory = totalSessionsAnalyzed >= 3;

  if (totalSessionsAnalyzed === 0) {
    return {
      totalSessionsAnalyzed: 0,
      hasSufficientHistory: false,
      counts: {
        totalRecurring: 0,
        needsPractice: 0,
        improving: 0,
        resolved: 0,
        insufficientData: 0,
      },
      recurringMistakes: [],
    };
  }

  // key -> { id, category, pattern, sessionCounts: Map<sessionIndex, count>, examples: [] }
  const patterns = new Map();

  const addEvidence = ({ key, category, pattern, sessionIndex, count = 1, example }) => {
    if (!patterns.has(key)) {
      patterns.set(key, {
        id: key,
        category,
        pattern,
        sessionCounts: new Map(),
        examples: [],
      });
    }
    const entry = patterns.get(key);
    entry.sessionCounts.set(
      sessionIndex,
      (entry.sessionCounts.get(sessionIndex) || 0) + count
    );
    if (example && entry.examples.length < 3) {
      entry.examples.push(example);
    }
  };

  ordered.forEach((session, sessionIndex) => {
    const dateIso =
      session.createdAt instanceof Date
        ? session.createdAt.toISOString()
        : String(session.createdAt);

    // 1. Grammar & sentence construction corrections
    const grammarList = Array.isArray(session.report?.grammarCorrections)
      ? session.report.grammarCorrections
      : [];
    for (const corr of grammarList) {
      const rule = classifyGrammarRule(corr);
      if (!rule) continue;
      addEvidence({
        key: rule.id,
        category: rule.category,
        pattern: rule.label,
        sessionIndex,
        count: 1,
        example: {
          sessionId: session.id,
          date: dateIso,
          original: typeof corr.original === 'string' ? corr.original : '',
          corrected: typeof corr.corrected === 'string' ? corr.corrected : '',
          note: typeof corr.explanation === 'string' ? corr.explanation : '',
        },
      });
    }

    // 2. Repeated vague/imprecise vocabulary terms
    const vocabList = Array.isArray(session.report?.vocabularySuggestions)
      ? session.report.vocabularySuggestions
      : [];
    for (const v of vocabList) {
      const origKey = normalizePhraseKey(v?.original);
      if (!origKey || origKey.length < 2 || origKey.length > 40) continue;
      addEvidence({
        key: `vocabulary:${origKey}`,
        category: 'Vocabulary',
        pattern: `Repeated imprecise phrasing: "${origKey}"`,
        sessionIndex,
        count: 1,
        example: {
          sessionId: session.id,
          date: dateIso,
          original: typeof v.original === 'string' ? v.original : origKey,
          corrected: typeof v.suggestion === 'string' ? v.suggestion : '',
          note: typeof v.reason === 'string' ? v.reason : '',
        },
      });
    }

    // 3. Repeated filler words from verbatim transcript
    const transcript = session.transcription?.transcript || '';
    if (transcript.trim().length > 0) {
      const fillerResult = extractFillerWords(transcript);
      for (const f of fillerResult.fillers) {
        addEvidence({
          key: `filler:${f.word}`,
          category: 'Filler Words',
          pattern: `Repeated filler word: "${f.word}"`,
          sessionIndex,
          count: f.count,
          example: {
            sessionId: session.id,
            date: dateIso,
            original: f.examples?.[0] || f.word,
            corrected: `Aim to pause briefly instead of saying "${f.word}".`,
            note: `Used ${f.count} ${f.count === 1 ? 'time' : 'times'} in this attempt.`,
          },
        });
      }
    }
  });

  const recurringMistakes = [];
  const counts = {
    totalRecurring: 0,
    needsPractice: 0,
    improving: 0,
    resolved: 0,
    insufficientData: 0,
  };

  for (const entry of patterns.values()) {
    const indices = Array.from(entry.sessionCounts.keys()).sort((a, b) => a - b);
    const sessionsAffected = indices.length;

    // Cross-session rule: MUST appear in >= 2 distinct sessions
    if (sessionsAffected < 2) continue;

    const totalOccurrences = Array.from(entry.sessionCounts.values()).reduce(
      (sum, c) => sum + c,
      0
    );
    const lastSeenIndex = indices[indices.length - 1];

    // Category-aware comparable session window:
    // Only compare against sessions sharing at least one interview category where
    // this pattern actually occurred (e.g., HR interviews never mark a Technical
    // mistake as resolved).
    const affectedCategories = new Set(
      indices
        .map((idx) => ordered[idx]?.category)
        .filter((cat) => typeof cat === 'string' && cat.length > 0)
    );

    const comparableIndices =
      affectedCategories.size > 0
        ? ordered
            .map((s, idx) => (affectedCategories.has(s.category) ? idx : -1))
            .filter((idx) => idx !== -1)
        : ordered.map((_, idx) => idx);

    const comparableCount = comparableIndices.length;
    const lastSeenComparablePos = comparableIndices.lastIndexOf(lastSeenIndex);
    const cleanTrailingSessions =
      lastSeenComparablePos !== -1
        ? comparableCount - 1 - lastSeenComparablePos
        : 0;

    // Compute earlier vs recent average per comparable session
    const midpoint = Math.floor(comparableCount / 2);
    let earlierSum = 0;
    let recentSum = 0;
    comparableIndices.forEach((sessionIdx, pos) => {
      const count = entry.sessionCounts.get(sessionIdx) || 0;
      if (pos < midpoint) earlierSum += count;
      else recentSum += count;
    });
    const earlierAvg = midpoint > 0 ? earlierSum / midpoint : 0;
    const recentDenom = Math.max(1, comparableCount - midpoint);
    const recentAvg = recentSum / recentDenom;

    let status;
    if (comparableCount < 3) {
      status = 'INSUFFICIENT_DATA';
      counts.insufficientData += 1;
    } else if (cleanTrailingSessions >= 2) {
      // Conservative: require at least 2 consecutive newer comparable clean sessions
      status = 'RESOLVED';
      counts.resolved += 1;
    } else if (
      cleanTrailingSessions === 1 ||
      (earlierAvg > 0 && recentAvg <= earlierAvg * 0.75)
    ) {
      status = 'IMPROVING';
      counts.improving += 1;
    } else {
      status = 'NEEDS_PRACTICE';
      counts.needsPractice += 1;
    }

    counts.totalRecurring += 1;

    const latestSession = ordered[lastSeenIndex];
    const latestDateIso =
      latestSession.createdAt instanceof Date
        ? latestSession.createdAt.toISOString()
        : String(latestSession.createdAt);

    recurringMistakes.push({
      id: entry.id,
      category: entry.category,
      pattern: entry.pattern,
      status,
      sessionsAffected,
      totalOccurrences,
      latestOccurrence: latestDateIso,
      cleanTrailingSessions,
      examples: [...entry.examples].reverse(),
    });
  }

  // Sort: NEEDS_PRACTICE first, then IMPROVING, INSUFFICIENT_DATA, RESOLVED; then by sessionsAffected desc
  const STATUS_RANK = {
    NEEDS_PRACTICE: 0,
    IMPROVING: 1,
    INSUFFICIENT_DATA: 2,
    RESOLVED: 3,
  };
  recurringMistakes.sort(
    (a, b) =>
      (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9) ||
      b.sessionsAffected - a.sessionsAffected ||
      b.totalOccurrences - a.totalOccurrences
  );

  return {
    totalSessionsAnalyzed,
    hasSufficientHistory,
    counts,
    recurringMistakes,
  };
};
