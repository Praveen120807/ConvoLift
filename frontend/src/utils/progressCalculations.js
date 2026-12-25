/**
 * Pure calculation helpers for the ConvoLift Progress screen.
 * Keeps all aggregation, sorting, and trend derivation logic separate from UI components.
 *
 * Avoids arbitrary improvement percentages — reports direct observed counts
 * and clearly distinguishes observed issue counts from estimated feedback scores.
 */

/**
 * Derives observed issue counts directly from a report object so that
 * Progress overview, trend charts, and history rows always match the report.
 */
export function countObservedIssues(report) {
  if (!report) {
    return { grammarIssues: 0, vocabularyIssues: 0, fillerWords: 0 };
  }
  const grammarIssues = Array.isArray(report.grammarIssues)
    ? report.grammarIssues.length
    : 0;
  const vocabularyIssues = Array.isArray(report.vocabularyImprovements)
    ? report.vocabularyImprovements.length
    : 0;
  const fillerWords = Array.isArray(report.fillerWords)
    ? report.fillerWords.reduce((sum, item) => sum + (item.count || 0), 0)
    : 0;

  return { grammarIssues, vocabularyIssues, fillerWords };
}

function getObservedForItem(item) {
  if (item?.report) {
    return countObservedIssues(item.report);
  }
  return item?.observed ?? { grammarIssues: 0, vocabularyIssues: 0, fillerWords: 0 };
}

export function sortHistoryChronologically(history = []) {
  return [...history].sort((a, b) => new Date(a.date) - new Date(b.date));
}

export function sortHistoryNewestFirst(history = []) {
  return [...history].sort((a, b) => new Date(b.date) - new Date(a.date));
}

export function computeObservedDeltaLabel(firstCount, latestCount) {
  if (firstCount === latestCount) {
    return 'No change observed';
  }
  const diff = latestCount - firstCount;
  if (diff < 0) {
    return `Down from ${firstCount} to ${latestCount} (${Math.abs(diff)} fewer)`;
  }
  return `Up from ${firstCount} to ${latestCount} (${diff} more)`;
}

export function computeProgressOverview(history = []) {
  const totalRecordings = history.length;
  const completedSessions = history.filter(
    (item) => item.status === 'completed'
  ).length;

  if (totalRecordings === 0) {
    return {
      totalRecordings: 0,
      completedSessions: 0,
      latestSession: null,
      grammarTrendLabel: 'No data yet',
      fillerTrendLabel: 'No data yet',
      latestEstimatedScore: null,
      firstEstimatedScore: null,
    };
  }

  const chronological = sortHistoryChronologically(history);
  const first = chronological[0];
  const latest = chronological[chronological.length - 1];
  const firstObs = getObservedForItem(first);
  const latestObs = getObservedForItem(latest);

  return {
    totalRecordings,
    completedSessions,
    latestSession: latest,
    grammarTrendLabel: computeObservedDeltaLabel(
      firstObs.grammarIssues,
      latestObs.grammarIssues
    ),
    fillerTrendLabel: computeObservedDeltaLabel(
      firstObs.fillerWords,
      latestObs.fillerWords
    ),
    latestEstimatedScore: latest.estimatedScore,
    firstEstimatedScore: first.estimatedScore,
  };
}

export function computeLearningTrends(history = []) {
  const chronological = sortHistoryChronologically(history);

  const buildSeries = (key) =>
    chronological.map((item) => ({
      id: item.id,
      date: item.date,
      title: item.title,
      value: getObservedForItem(item)[key],
    }));

  const grammarPoints = buildSeries('grammarIssues');
  const vocabularyPoints = buildSeries('vocabularyIssues');
  const fillerPoints = buildSeries('fillerWords');

  const summarize = (points) => {
    if (points.length === 0) {
      return {
        first: 0,
        latest: 0,
        direction: 'flat',
        summaryText: 'No recordings yet.',
      };
    }
    const first = points[0].value;
    const latest = points[points.length - 1].value;
    const direction =
      latest < first ? 'improving' : latest > first ? 'rising' : 'flat';

    return {
      first,
      latest,
      direction,
      summaryText: computeObservedDeltaLabel(first, latest),
    };
  };

  return [
    {
      id: 'grammar',
      label: 'Grammar issues',
      unit: 'issues per answer',
      description: 'Observed grammar and sentence-construction issues.',
      points: grammarPoints,
      ...summarize(grammarPoints),
    },
    {
      id: 'vocabulary',
      label: 'Vocabulary flags',
      unit: 'flags per answer',
      description: 'Observed vague or repetitive expressions.',
      points: vocabularyPoints,
      ...summarize(vocabularyPoints),
    },
    {
      id: 'fillers',
      label: 'Filler words',
      unit: 'words per answer',
      description: 'Observed occurrences of "um", "uh", and "like".',
      points: fillerPoints,
      ...summarize(fillerPoints),
    },
  ];
}

export function computeMistakeCounts(mistakes = []) {
  const resolved = mistakes.filter((m) => m.status === 'resolved').length;
  const needsPractice = mistakes.filter(
    (m) => m.status === 'needs_practice'
  ).length;
  return { total: mistakes.length, resolved, needsPractice };
}
