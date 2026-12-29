/**
 * Deterministic, context-aware filler-word extractor for verbatim transcripts.
 * Never invents counts or infers fillers from audio duration.
 */

const UNCONDITIONAL_FILLERS = [
  'you know',
  'i mean',
  'erm',
  'hmm',
  'um',
  'uh',
  'ah',
];

const DETERMINERS_BEFORE_TYPE =
  /(?:^|[\s,.;:!?("'“”‘’])(a|an|the|what|which|this|that|these|those|some|every|any|another|certain|different|same)\s+$/i;

const LITERAL_LIKE_BEFORE =
  /(?:^|[\s,.;:!?("'“”‘’])(i|we|they|you|he|she|people|students|users|developers|would|really|also|actually|always|never|still|don't|dont|do|did|didn't|didnt|does|doesn't|doesnt|might|will|to|looks?|looked|feels?|felt|sounds?|sounded|seems?|seemed|just|more|much|very|something|anything|nothing|everything|acts?|acted|works?|worked|taste[sd]?|smells?|smelled)\s+$/i;

const LITERAL_ACTUALLY_BEFORE =
  /(?:^|[\s,.;:!?("'“”‘’])(not|never|don't|dont|didn't|didnt|doesn't|doesnt|isn't|isnt|wasn't|wasnt|aren't|arent|weren't|werent|won't|wont|can't|cant|cannot|couldn't|couldnt|haven't|havent|hasn't|hasnt)\s+$/i;

const LITERAL_BASICALLY_AFTER =
  /^\s+(correct|true|false|sound|fine|right|wrong|same|unchanged|finished|done|ready|complete|equal|identical|working)\b/i;

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildSnippet = (text, start, end) => {
  const snippetStart = Math.max(0, start - 28);
  const snippetEnd = Math.min(text.length, end + 28);
  let snippet = text.slice(snippetStart, snippetEnd).replace(/\s+/g, ' ').trim();
  if (snippetStart > 0) snippet = `…${snippet}`;
  if (snippetEnd < text.length) snippet = `${snippet}…`;
  return snippet;
};

const countMatches = (text, phrase, shouldCountFn = () => true) => {
  const pattern = new RegExp(`(?<![a-zA-Z0-9'])${escapeRegExp(phrase)}(?![a-zA-Z0-9'])`, 'gi');
  const matches = [];
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const before = text.slice(Math.max(0, start - 32), start);
    const after = text.slice(end, Math.min(text.length, end + 32));
    if (shouldCountFn({ before, after, raw: match[0], start, end, text })) {
      matches.push({ start, end });
    }
  }
  return matches;
};

export const extractFillerWords = (rawTranscript) => {
  if (typeof rawTranscript !== 'string' || rawTranscript.trim().length === 0) {
    return {
      totalCount: 0,
      wordCount: 0,
      fillerRatePercent: 0,
      fillers: [],
    };
  }

  const text = rawTranscript.trim();
  const wordMatches = text.match(/[a-zA-Z0-9'-]+/g) || [];
  const wordCount = wordMatches.length;

  const grouped = new Map();
  const record = (word, hits) => {
    if (hits.length === 0) return;
    const examples = hits
      .slice(0, 2)
      .map((h) => buildSnippet(text, h.start, h.end));
    grouped.set(word, {
      word,
      count: hits.length,
      examples,
    });
  };

  // 1. Unconditional hesitation & discourse markers
  for (const phrase of UNCONDITIONAL_FILLERS) {
    record(phrase, countMatches(text, phrase));
  }

  // 2. "sort of" / "kind of" (exclude noun-type phrases like "a kind of database")
  for (const phrase of ['sort of', 'kind of']) {
    record(
      phrase,
      countMatches(text, phrase, ({ before }) => !DETERMINERS_BEFORE_TYPE.test(before))
    );
  }

  // 3. "actually" (exclude negated/literal contrast like "didn't actually work")
  record(
    'actually',
    countMatches(text, 'actually', ({ before, after }) => {
      if (LITERAL_ACTUALLY_BEFORE.test(before)) return false;
      // Count parenthetical/comma-delimited or clause-initial uses
      const commaBound = /,\s*$/.test(before) || /^\s*,/.test(after);
      const sentenceStart = /(?:^|[.!?]\s*)$/.test(before);
      return commaBound || sentenceStart;
    })
  );

  // 4. "basically" (exclude literal adverbial sense like "basically correct")
  record(
    'basically',
    countMatches(text, 'basically', ({ after }) => !LITERAL_BASICALLY_AFTER.test(after))
  );

  // 4b. "literally" (exclude literal phrasing like "literally translated")
  record(
    'literally',
    countMatches(
      text,
      'literally',
      ({ before, after }) =>
        !/\b(taken|meant|speaking)\s+$/i.test(before) &&
        !/^\s+(translated|true|false|word-for-word|exact|verbatim)\b/i.test(after)
    )
  );

  // 5. "like" (ONLY conversational filler uses — never "I like", "would like", "looks like", etc.)
  record(
    'like',
    countMatches(text, 'like', ({ before, after }) => {
      if (LITERAL_LIKE_BEFORE.test(before)) return false;
      const surroundedByCommas = /,\s*$/.test(before) && /^\s*,/.test(after);
      const leadingComma = /^\s*,/.test(after) && /(?:^|[.!?]\s*|,\s*)$/.test(before);
      const followedByFiller = /^\s+(um|uh|erm|ah|you know|i mean)\b/i.test(after);
      const precededByFiller = /\b(um|uh|erm|ah),?\s+$/i.test(before);
      return surroundedByCommas || leadingComma || followedByFiller || precededByFiller;
    })
  );

  const fillers = Array.from(grouped.values()).sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word)
  );

  const totalCount = fillers.reduce((sum, item) => sum + item.count, 0);
  const fillerRatePercent =
    wordCount > 0 ? Math.round((totalCount / wordCount) * 1000) / 10 : 0;

  return {
    totalCount,
    wordCount,
    fillerRatePercent,
    fillers,
  };
};
