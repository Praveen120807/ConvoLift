import { createHash } from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { LANGUAGE_BY_CODE } from '../config/languages.js';
import { createHttpError } from '../utils/validation.util.js';
import { TEST_LANGUAGES } from './sarvamTest.service.js';

const NINE_DIMENSIONS = [
  { key: 'fluency', label: 'Fluency' },
  { key: 'grammar', label: 'Grammar' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'pronunciation', label: 'Pronunciation' },
  { key: 'clarity', label: 'Clarity' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'structure', label: 'Structure' },
  { key: 'listening', label: 'Listening' },
  { key: 'followUp', label: 'Follow-up responses' },
];

const SHARED_DIMENSIONS = [
  { key: 'grammar', label: 'Grammar', recordField: 'grammarScore' },
  { key: 'vocabulary', label: 'Vocabulary', recordField: 'vocabularyScore' },
  { key: 'clarity', label: 'Clarity', recordField: 'clarityScore' },
  { key: 'relevance', label: 'Relevance', recordField: 'relevanceCatScore' },
  { key: 'structure', label: 'Structure', recordField: 'structureScore' },
];

const CATEGORY_ALIGNMENT_MAP = [
  {
    recordCategory: 'Introduction',
    testCategories: ['General Communication', 'Professional Communication'],
    label: 'Introduction / General Communication',
  },
  {
    recordCategory: 'Technical',
    testCategories: ['Technical Interview'],
    label: 'Technical Interview',
  },
  {
    recordCategory: 'Behavioural',
    testCategories: ['Behavioural Interview'],
    label: 'Behavioural Interview',
  },
  {
    recordCategory: 'HR',
    testCategories: ['HR Interview'],
    label: 'HR Interview',
  },
];

const DIMENSION_GUIDANCE = {
  fluency: {
    activity:
      'Complete 90-second uninterrupted speaking drills without pausing to self-edit mid-sentence.',
    defaultCategory: 'Introduction',
  },
  grammar: {
    activity:
      'Practice concise 4-sentence answers focusing on consistent verb tense and subject-verb agreement.',
    defaultCategory: 'HR',
  },
  vocabulary: {
    activity:
      'Record answers replacing vague words ("things", "good", "stuff") with precise domain terminology.',
    defaultCategory: 'Technical',
  },
  pronunciation: {
    activity:
      'Practice clear syllable articulation and deliberate pacing at 120–140 words per minute.',
    defaultCategory: 'Introduction',
  },
  clarity: {
    activity:
      'Lead with a 1-sentence direct takeaway before explaining supporting details.',
    defaultCategory: 'HR',
  },
  relevance: {
    activity:
      'Restate the core prompt requirement in your opening sentence and verify every point answers it directly.',
    defaultCategory: 'Technical',
  },
  structure: {
    activity:
      'Use the STAR (Situation, Task, Action, Result) or PREP framework to organize every response.',
    defaultCategory: 'Behavioural',
  },
  listening: {
    activity:
      'Paraphrase the key constraint of the question before answering to demonstrate active comprehension.',
    defaultCategory: 'HR',
  },
  followUp: {
    activity:
      'Practice 2-sentence rapid follow-up responses that add a concrete metric or example.',
    defaultCategory: 'Technical',
  },
};

const TEST_TO_RECORD_CATEGORY = {
  'General Communication': 'Introduction',
  'Professional Communication': 'Introduction',
  'Technical Interview': 'Technical',
  'Behavioural Interview': 'Behavioural',
  'HR Interview': 'HR',
};

const aiNarrativeCache = new Map();
const MAX_AI_CACHE_ENTRIES = 200;

const getLanguageName = (code) =>
  LANGUAGE_BY_CODE.get(code)?.name || code || 'English';

const formatShortDate = (dateValue) => {
  try {
    return new Date(dateValue).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
};

const mean = (nums) =>
  nums.length > 0 ? nums.reduce((s, n) => s + n, 0) / nums.length : null;

const stdDev = (nums) => {
  if (nums.length < 2) return 0;
  const avg = mean(nums);
  const variance =
    nums.reduce((s, n) => s + (n - avg) ** 2, 0) / nums.length;
  return Math.sqrt(variance);
};

/**
 * Classifies a numeric series (>= 3 points) into meaningful trend vs normal variation.
 */
const classifySeriesTrend = (values) => {
  if (values.length < 3) {
    return { kind: 'insufficient', netChange: null, range: null, sd: null };
  }
  const first = values[0];
  const last = values[values.length - 1];
  const netChange = Math.round(last - first);
  const range = Math.max(...values) - Math.min(...values);
  const sd = Number(stdDev(values).toFixed(1));

  // Recent 3 window
  const recent = values.slice(-3);
  const recentNet = Math.round(recent[recent.length - 1] - recent[0]);
  const isMonotonicUp = recent[0] <= recent[1] && recent[1] <= recent[2] && recentNet >= 4;
  const isMonotonicDown = recent[0] >= recent[1] && recent[1] >= recent[2] && recentNet <= -4;

  if (sd >= 7 || range >= 14) {
    if (netChange >= 8 && isMonotonicUp) {
      return { kind: 'improved', netChange, range, sd };
    }
    if (netChange <= -8 && isMonotonicDown) {
      return { kind: 'declined', netChange, range, sd };
    }
    return { kind: 'inconsistent', netChange, range, sd };
  }

  if (netChange >= 5 || isMonotonicUp) {
    return { kind: 'improved', netChange, range, sd };
  }
  if (netChange <= -5 || isMonotonicDown) {
    return { kind: 'declined', netChange, range, sd };
  }
  if (range <= 4) {
    return { kind: 'stable', netChange, range, sd };
  }
  return { kind: 'normal_variation', netChange, range, sd };
};

const computePracticeFrequency = (sessions, now = new Date()) => {
  const msDay = 24 * 60 * 60 * 1000;
  const nowMs = now.getTime();
  const last7Days = sessions.filter(
    (s) => nowMs - new Date(s.createdAt).getTime() <= 7 * msDay
  ).length;
  const last30Days = sessions.filter(
    (s) => nowMs - new Date(s.createdAt).getTime() <= 30 * msDay
  ).length;

  let perWeek = 0;
  if (sessions.length > 0) {
    const earliestMs = Math.min(
      ...sessions.map((s) => new Date(s.createdAt).getTime())
    );
    const weeksSpan = Math.max(1, (nowMs - earliestMs) / (7 * msDay));
    perWeek = Number((sessions.length / weeksSpan).toFixed(1));
  }

  return {
    last7Days,
    last30Days,
    perWeek,
  };
};

/**
 * Generates deterministic per-language insights without ever comparing scores across languages.
 */
const buildLanguageScopedInsights = (assessmentsForLang, languageCode) => {
  const langName = getLanguageName(languageCode);
  const insights = [];
  const count = assessmentsForLang.length;

  if (count === 0) return insights;

  if (count === 1) {
    const only = assessmentsForLang[0];
    insights.push({
      id: `baseline-${languageCode}`,
      type: 'insufficient_data',
      language: languageCode,
      languageName: langName,
      title: `${langName}: Baseline established (${only.overallScore}/100)`,
      description: `Only 1 completed ${langName} assessment exists (${only.category} on ${formatShortDate(only.endedAt || only.createdAt)}). Complete at least 2–3 ${langName} assessments to distinguish real trends from normal variation.`,
      evidence: [
        {
          assessmentId: only.id,
          date: only.endedAt || only.createdAt,
          category: only.category,
          score: only.overallScore,
          language: languageCode,
          languageName: langName,
        },
      ],
    });
    return insights;
  }

  // Overall score trend within this language
  const overallScores = assessmentsForLang.map((a) => a.overallScore);
  const overallTrend = classifySeriesTrend(overallScores);
  const recentEvidence = assessmentsForLang.slice(-3).map((a) => ({
    assessmentId: a.id,
    date: a.endedAt || a.createdAt,
    category: a.category,
    score: a.overallScore,
    language: languageCode,
    languageName: langName,
  }));

  if (count === 2) {
    const delta = overallScores[1] - overallScores[0];
    const absDelta = Math.abs(delta);
    insights.push({
      id: `pairwise-${languageCode}`,
      type: absDelta >= 5 ? (delta > 0 ? 'improvement' : 'decline') : 'normal_variation',
      language: languageCode,
      languageName: langName,
      title:
        absDelta >= 5
          ? `${langName}: Overall score ${delta > 0 ? 'rose' : 'dipped'} by ${absDelta} points`
          : `${langName}: Early score variation (${overallScores[0]} → ${overallScores[1]})`,
      description:
        absDelta >= 5
          ? `Across your 2 ${langName} assessments, your overall score moved from ${overallScores[0]} to ${overallScores[1]} (${delta > 0 ? '+' : ''}${delta} pts). Complete one more ${langName} assessment to confirm a sustained trend.`
          : `Your 2 ${langName} assessments scored ${overallScores[0]} and ${overallScores[1]}, which falls within normal score variation. A third assessment will establish a clearer trend.`,
      evidence: recentEvidence,
    });
  } else {
    if (overallTrend.kind === 'improved') {
      insights.push({
        id: `overall-up-${languageCode}`,
        type: 'improvement',
        language: languageCode,
        languageName: langName,
        title: `${langName}: Meaningful upward progression (+${overallTrend.netChange} pts)`,
        description: `Across ${count} ${langName} assessments, your overall score improved from ${overallScores[0]} to ${overallScores[overallScores.length - 1]} (beyond normal variation, range ${overallTrend.range} pts).`,
        evidence: recentEvidence,
      });
    } else if (overallTrend.kind === 'declined') {
      insights.push({
        id: `overall-down-${languageCode}`,
        type: 'decline',
        language: languageCode,
        languageName: langName,
        title: `${langName}: Recent score dip (${overallTrend.netChange} pts)`,
        description: `Across ${count} ${langName} assessments, your overall score shifted from ${overallScores[0]} to ${overallScores[overallScores.length - 1]}. Review your weakest dimensions below before your next test.`,
        evidence: recentEvidence,
      });
    } else if (overallTrend.kind === 'inconsistent') {
      insights.push({
        id: `overall-inconsistent-${languageCode}`,
        type: 'inconsistency',
        language: languageCode,
        languageName: langName,
        title: `${langName}: Scores vary widely across attempts (${overallTrend.range}-pt spread)`,
        description: `Across ${count} ${langName} assessments, scores ranged from ${Math.min(...overallScores)} to ${Math.max(...overallScores)} (SD ${overallTrend.sd}), indicating inconsistent performance across topics or sessions.`,
        evidence: recentEvidence,
      });
    } else if (overallTrend.kind === 'stable') {
      insights.push({
        id: `overall-stable-${languageCode}`,
        type: 'stability',
        language: languageCode,
        languageName: langName,
        title: `${langName}: Overall performance has remained steady`,
        description: `Across ${count} ${langName} assessments, scores stayed within a tight ${overallTrend.range}-point band around ${Math.round(mean(overallScores))}/100.`,
        evidence: recentEvidence,
      });
    } else {
      insights.push({
        id: `overall-var-${languageCode}`,
        type: 'normal_variation',
        language: languageCode,
        languageName: langName,
        title: `${langName}: Normal score variation across ${count} assessments`,
        description: `Your ${langName} scores (${overallScores.slice(-3).join(' → ')}) reflect normal session-to-session variation rather than a decisive shift.`,
        evidence: recentEvidence,
      });
    }
  }

  // Dimension-level trends within this language (>= 3 valid scores)
  for (const dim of NINE_DIMENSIONS) {
    const dimPoints = [];
    for (const a of assessmentsForLang) {
      const s = a.skillScores?.[dim.key]?.score;
      if (typeof s === 'number' && Number.isFinite(s)) {
        dimPoints.push({
          assessmentId: a.id,
          date: a.endedAt || a.createdAt,
          category: a.category,
          score: s,
          language: languageCode,
          languageName: langName,
        });
      }
    }
    if (dimPoints.length < 3) continue;

    const vals = dimPoints.map((p) => p.score);
    const trend = classifySeriesTrend(vals);
    if (trend.kind === 'improved') {
      insights.push({
        id: `dim-up-${languageCode}-${dim.key}`,
        type: 'improvement',
        language: languageCode,
        languageName: langName,
        dimension: dim.key,
        title: `${langName}: ${dim.label} has improved (+${trend.netChange} pts)`,
        description: `${dim.label} progressed from ${vals[0]} to ${vals[vals.length - 1]} across ${dimPoints.length} ${langName} assessments.`,
        evidence: dimPoints.slice(-3),
      });
    } else if (trend.kind === 'inconsistent') {
      insights.push({
        id: `dim-inconsistent-${languageCode}-${dim.key}`,
        type: 'inconsistency',
        language: languageCode,
        languageName: langName,
        dimension: dim.key,
        title: `${langName}: ${dim.label} is your most inconsistent dimension (${trend.range}-pt range)`,
        description: `${dim.label} fluctuated between ${Math.min(...vals)} and ${Math.max(...vals)} across ${dimPoints.length} ${langName} assessments.`,
        evidence: dimPoints.slice(-3),
      });
    } else if (trend.kind === 'stable') {
      insights.push({
        id: `dim-stable-${languageCode}-${dim.key}`,
        type: 'stability',
        language: languageCode,
        languageName: langName,
        dimension: dim.key,
        title: `${langName}: ${dim.label} has remained stable`,
        description: `${dim.label} held steady within ${trend.range} points (avg ${Math.round(mean(vals))}/100) across ${dimPoints.length} ${langName} assessments.`,
        evidence: dimPoints.slice(-3),
      });
    }
  }

  // Same-language category comparison
  const byCategory = new Map();
  for (const a of assessmentsForLang) {
    if (!byCategory.has(a.category)) byCategory.set(a.category, []);
    byCategory.get(a.category).push(a);
  }
  if (byCategory.size >= 2) {
    const catStats = [...byCategory.entries()].map(([cat, list]) => ({
      category: cat,
      avg: Math.round(mean(list.map((x) => x.overallScore))),
      count: list.length,
      latest: list[list.length - 1],
    }));
    catStats.sort((a, b) => b.avg - a.avg);
    const highest = catStats[0];
    const lowest = catStats[catStats.length - 1];
    if (highest.avg - lowest.avg >= 6) {
      insights.push({
        id: `cat-gap-${languageCode}`,
        type: 'category_gap',
        language: languageCode,
        languageName: langName,
        title: `${langName}: ${lowest.category} trails ${highest.category} by ${highest.avg - lowest.avg} pts`,
        description: `Within ${langName} assessments, ${lowest.category} averages ${lowest.avg}/100 (${lowest.count} test${lowest.count > 1 ? 's' : ''}) compared to ${highest.avg}/100 in ${highest.category} (${highest.count} test${highest.count > 1 ? 's' : ''}).`,
        evidence: [
          {
            assessmentId: lowest.latest.id,
            date: lowest.latest.endedAt || lowest.latest.createdAt,
            category: lowest.category,
            score: lowest.latest.overallScore,
            language: languageCode,
            languageName: langName,
          },
          {
            assessmentId: highest.latest.id,
            date: highest.latest.endedAt || highest.latest.createdAt,
            category: highest.category,
            score: highest.latest.overallScore,
            language: languageCode,
            languageName: langName,
          },
        ],
      });
    }
  }

  // Cap per language to avoid noisy UI while keeping highest-signal items
  const priorityOrder = {
    improvement: 1,
    decline: 2,
    category_gap: 3,
    inconsistency: 4,
    stability: 5,
    normal_variation: 6,
    insufficient_data: 7,
  };
  insights.sort((a, b) => (priorityOrder[a.type] || 9) - (priorityOrder[b.type] || 9));
  return insights.slice(0, 5);
};

/**
 * Computes 9-dimension strengths & weaknesses from persisted Test assessments.
 * Missing dimensions are skipped (never coerced to 0).
 */
const buildStrengthsAndWeaknesses = (assessmentsForScope) => {
  const dimStats = [];

  for (const dim of NINE_DIMENSIONS) {
    const entries = [];
    for (const a of assessmentsForScope) {
      const s = a.skillScores?.[dim.key]?.score;
      if (typeof s === 'number' && Number.isFinite(s)) {
        entries.push({
          assessmentId: a.id,
          date: a.endedAt || a.createdAt,
          category: a.category,
          language: a.language,
          languageName: getLanguageName(a.language),
          score: s,
        });
      }
    }
    if (entries.length === 0) continue;

    const scores = entries.map((e) => e.score);
    const avg = Math.round(mean(scores));
    const latest = entries[entries.length - 1];
    const previous = entries.length > 1 ? entries[entries.length - 2] : null;
    const delta = previous ? latest.score - previous.score : null;
    const range = Math.max(...scores) - Math.min(...scores);

    dimStats.push({
      key: dim.key,
      label: dim.label,
      count: entries.length,
      averageScore: avg,
      latestScore: latest.score,
      delta,
      range,
      entries,
    });
  }

  if (dimStats.length === 0) {
    return {
      analyzedCount: 0,
      strengths: [],
      weaknesses: [],
    };
  }

  const byStrength = [...dimStats].sort(
    (a, b) => b.averageScore - a.averageScore || b.latestScore - a.latestScore
  );
  const strengths = byStrength.slice(0, Math.min(2, byStrength.length)).map((d) => ({
    key: d.key,
    label: d.label,
    averageScore: d.averageScore,
    latestScore: d.latestScore,
    delta: d.delta,
    evidence: d.entries.slice(-2),
    summary: `Averaged ${d.averageScore}/100 across ${d.count} scored assessment${d.count > 1 ? 's' : ''} (latest: ${d.latestScore}/100).`,
  }));

  // Weaknesses: lowest scoring dimensions (excluding top strengths when >= 3 dimensions exist)
  const strengthKeys = new Set(
    dimStats.length >= 3 ? strengths.map((s) => s.key) : []
  );
  const weaknessCandidates = [...dimStats]
    .filter((d) => !strengthKeys.has(d.key))
    .sort((a, b) => a.averageScore - b.averageScore || a.latestScore - b.latestScore)
    .slice(0, 2);

  // Pick suggested Record category from user's weakest Test category if available
  const catAverages = new Map();
  for (const a of assessmentsForScope) {
    if (!catAverages.has(a.category)) catAverages.set(a.category, []);
    catAverages.get(a.category).push(a.overallScore);
  }
  let weakestTestCategory = null;
  let lowestCatAvg = Infinity;
  for (const [cat, scores] of catAverages.entries()) {
    const avg = mean(scores);
    if (avg < lowestCatAvg) {
      lowestCatAvg = avg;
      weakestTestCategory = cat;
    }
  }

  const weaknesses = weaknessCandidates.map((d) => {
    const guidance = DIMENSION_GUIDANCE[d.key] || {
      activity: `Practice focused ${d.label.toLowerCase()} drills with structured self-review.`,
      defaultCategory: 'Introduction',
    };
    const suggestedRecordCategory =
      (weakestTestCategory && TEST_TO_RECORD_CATEGORY[weakestTestCategory]) ||
      guidance.defaultCategory;
    const targetScore = Math.min(95, Math.max(d.averageScore + 6, 78));

    let whyIdentified = `${d.label} is among your lowest-scoring dimensions (avg ${d.averageScore}/100 across ${d.count} assessment${d.count > 1 ? 's' : ''}).`;
    if (d.delta !== null && d.delta <= -4) {
      whyIdentified = `${d.label} averaged ${d.averageScore}/100 and dropped by ${Math.abs(d.delta)} points in your latest assessment.`;
    } else if (d.count >= 3 && d.range >= 14) {
      whyIdentified = `${d.label} averaged ${d.averageScore}/100 with a ${d.range}-point spread across attempts.`;
    }

    return {
      key: d.key,
      label: d.label,
      averageScore: d.averageScore,
      latestScore: d.latestScore,
      delta: d.delta,
      whyIdentified,
      evidence: d.entries.slice(-3),
      recommendedActivity: guidance.activity,
      suggestedRecordCategory,
      measurableTarget: `Raise ${d.label} from ${d.latestScore} to ${targetScore}+ over your next 2 assessments.`,
    };
  });

  return {
    analyzedCount: dimStats.length,
    strengths,
    weaknesses,
  };
};

/**
 * Connects Record practice activity with Test assessment outcomes without merging scores or claiming causation.
 */
const buildPracticeVsPerformance = (recordSessions, testAssessments) => {
  const completedRecord = recordSessions.filter(
    (s) => s.status === 'COMPLETED' && s.report && typeof s.report.overallScore === 'number'
  );
  const completedTest = testAssessments.filter(
    (a) => a.status === 'COMPLETED' && typeof a.overallScore === 'number'
  );

  const practiceFrequency = computePracticeFrequency(recordSessions);

  const testScoreProgression = completedTest.map((a) => ({
    id: a.id,
    date: a.endedAt || a.createdAt,
    score: a.overallScore,
    language: a.language,
    languageName: getLanguageName(a.language),
    category: a.category,
  }));

  const practiceScoreProgression = completedRecord.map((s) => ({
    id: s.id,
    date: s.createdAt,
    score: s.report.overallScore,
    language: s.transcription?.languageCode || 'en-IN',
    languageName: getLanguageName(s.transcription?.languageCode || 'en-IN'),
    category: s.category,
  }));

  const skillComparisons = SHARED_DIMENSIONS.map(({ key, label, recordField }) => {
    const recScores = completedRecord
      .map((s) => s.report?.[recordField])
      .filter((v) => typeof v === 'number' && Number.isFinite(v));
    const testScores = completedTest
      .map((a) => a.skillScores?.[key]?.score)
      .filter((v) => typeof v === 'number' && Number.isFinite(v));

    return {
      key,
      label,
      practiceAvg: recScores.length > 0 ? Math.round(mean(recScores)) : null,
      practiceCount: recScores.length,
      assessmentAvg: testScores.length > 0 ? Math.round(mean(testScores)) : null,
      assessmentCount: testScores.length,
    };
  });

  const categoryAlignment = [];
  const observedPatterns = [];

  for (const mapping of CATEGORY_ALIGNMENT_MAP) {
    const recInCat = completedRecord.filter(
      (s) => s.category === mapping.recordCategory
    );
    const testInCat = completedTest.filter((a) =>
      mapping.testCategories.includes(a.category)
    );

    if (recInCat.length === 0 && testInCat.length === 0) continue;

    const latestTest = testInCat.length > 0 ? testInCat[testInCat.length - 1] : null;
    const firstTest = testInCat.length > 1 ? testInCat[0] : null;
    const testDelta =
      latestTest && firstTest
        ? latestTest.overallScore - firstTest.overallScore
        : null;

    categoryAlignment.push({
      label: mapping.label,
      recordCategory: mapping.recordCategory,
      practiceCount: recInCat.length,
      assessmentCount: testInCat.length,
      latestAssessmentScore: latestTest ? latestTest.overallScore : null,
      assessmentDelta: testDelta,
    });

    if (recInCat.length >= 2 && testInCat.length >= 2 && testDelta !== null) {
      if (testDelta >= 4) {
        observedPatterns.push(
          `Your ${recInCat.length} ${mapping.recordCategory} practice sessions coincide with a +${testDelta} point change in ${mapping.label} assessment scores (${firstTest.overallScore} → ${latestTest.overallScore}).`
        );
      } else if (testDelta <= -4) {
        observedPatterns.push(
          `Despite ${recInCat.length} ${mapping.recordCategory} practice sessions, ${mapping.label} assessment scores dipped by ${Math.abs(testDelta)} points (${firstTest.overallScore} → ${latestTest.overallScore}) — consider reviewing feedback details.`
        );
      }
    }
  }

  if (observedPatterns.length === 0) {
    if (completedRecord.length > 0 && completedTest.length === 0) {
      observedPatterns.push(
        `You have completed ${completedRecord.length} Record practice session${completedRecord.length > 1 ? 's' : ''} and no formal Test assessments yet. Take a Test assessment to benchmark your practice.`
      );
    } else if (completedRecord.length === 0 && completedTest.length > 0) {
      observedPatterns.push(
        `You have completed ${completedTest.length} Test assessment${completedTest.length > 1 ? 's' : ''} with 0 Record practice sessions. Adding targeted Record practice helps build consistency between assessments.`
      );
    } else if (completedRecord.length > 0 && completedTest.length === 1) {
      observedPatterns.push(
        `Your recent practice activity (${completedRecord.length} Record session${completedRecord.length > 1 ? 's' : ''}) provides a starting base alongside your first Test assessment (${completedTest[0].overallScore}/100). Complete a second Test in the same language to observe progression.`
      );
    }
  }

  return {
    totalCompletedPractice: completedRecord.length,
    totalRecordSessions: recordSessions.length,
    totalCompletedAssessments: completedTest.length,
    practiceFrequency,
    testScoreProgression,
    practiceScoreProgression,
    skillComparisons,
    categoryAlignment,
    observedPatterns,
  };
};

/**
 * Generates a non-repetitive, context-aware Personalized Next Action.
 */
const buildNextAction = ({
  selectedLanguage,
  activeLanguage,
  assessmentsForScope,
  recordSessions,
  weaknesses,
}) => {
  const targetLangCode =
    selectedLanguage !== 'all' ? selectedLanguage : activeLanguage || 'en-IN';
  const targetLangName = getLanguageName(targetLangCode);
  const completedRecord = recordSessions.filter((s) => s.status === 'COMPLETED');

  if (assessmentsForScope.length === 0 && completedRecord.length === 0) {
    return {
      title: `Your next focus: Establish a ${targetLangName} baseline`,
      suggestedActivity: `Complete 1 Introduction session in Record or take a 20-minute Screening Test in ${targetLangName} to unlock personalized insights.`,
      suggestedCategory: 'Introduction',
      targetSessions: 1,
      language: targetLangCode,
      languageName: targetLangName,
      actionType: 'start_baseline',
      route: '/record',
      ctaLabel: 'Start Record Practice',
    };
  }

  if (assessmentsForScope.length === 0 && completedRecord.length > 0) {
    const latestRec = completedRecord[completedRecord.length - 1];
    return {
      title: `Your next focus: Benchmark your ${targetLangName} skills in a formal Test`,
      suggestedActivity: `You have ${completedRecord.length} completed Record practice session${completedRecord.length > 1 ? 's' : ''} (most recently ${latestRec.category}). Take a formal Test assessment in ${targetLangName} to measure your 9-dimension baseline.`,
      suggestedCategory: latestRec.category,
      targetSessions: 1,
      language: targetLangCode,
      languageName: targetLangName,
      actionType: 'take_test',
      route: '/test',
      ctaLabel: 'Start Test Assessment',
    };
  }

  // Rotate between primary and secondary weakness if user already practiced the primary category recently
  const recentRecordCategories = completedRecord
    .slice(-3)
    .map((s) => s.category);

  let chosenWeakness = weaknesses[0] || null;
  if (
    weaknesses.length > 1 &&
    recentRecordCategories.filter(
      (c) => c === weaknesses[0].suggestedRecordCategory
    ).length >= 2
  ) {
    chosenWeakness = weaknesses[1];
  }

  if (chosenWeakness) {
    const recentInSuggested = recentRecordCategories.filter(
      (c) => c === chosenWeakness.suggestedRecordCategory
    ).length;
    const neededSessions = Math.max(1, 3 - recentInSuggested);
    return {
      title: `Your next focus: Improve ${chosenWeakness.label.toLowerCase()} (${targetLangName})`,
      suggestedActivity: `Complete ${neededSessions} ${chosenWeakness.suggestedRecordCategory} practice session${neededSessions > 1 ? 's' : ''} in Record (${chosenWeakness.recommendedActivity}) before attempting another ${targetLangName} Test.`,
      suggestedCategory: chosenWeakness.suggestedRecordCategory,
      targetSessions: neededSessions,
      focusDimension: chosenWeakness.key,
      language: targetLangCode,
      languageName: targetLangName,
      actionType: 'practice_record',
      route: `/record?category=${encodeURIComponent(chosenWeakness.suggestedRecordCategory)}`,
      ctaLabel: `Practice ${chosenWeakness.suggestedRecordCategory} in Record`,
    };
  }

  return {
    title: `Your next focus: Sustain ${targetLangName} consistency`,
    suggestedActivity: `Complete 2 mixed-category Record sessions before your next ${targetLangName} Test assessment.`,
    suggestedCategory: 'Technical',
    targetSessions: 2,
    language: targetLangCode,
    languageName: targetLangName,
    actionType: 'practice_record',
    route: '/record',
    ctaLabel: 'Open Record Practice',
  };
};

/**
 * Optional Sarvam 105B natural-language synthesis over compact deterministic summary stats ONLY.
 * Gracefully degrades on timeout, missing key, or invalid output.
 */
const synthesizeAiSummaryWithSarvam = async ({
  languageCode,
  languageName,
  insights,
  strengths,
  weaknesses,
  practiceVsPerformance,
  nextAction,
}, fetchImpl = fetch) => {
  if (!env.sarvamApiKey) {
    return { aiSummary: null, aiStatus: 'skipped' };
  }

  const compactStats = {
    language: languageName,
    completedAssessments: practiceVsPerformance.totalCompletedAssessments,
    completedPractice: practiceVsPerformance.totalCompletedPractice,
    practiceLast7Days: practiceVsPerformance.practiceFrequency.last7Days,
    topStrengths: strengths.map((s) => ({
      skill: s.label,
      avg: s.averageScore,
      latest: s.latestScore,
    })),
    weaknesses: weaknesses.map((w) => ({
      skill: w.label,
      avg: w.averageScore,
      latest: w.latestScore,
    })),
    deterministicHighlights: insights.slice(0, 3).map((i) => i.title),
    nextFocus: nextAction.title,
  };

  const fingerprint = createHash('sha256')
    .update(JSON.stringify(compactStats), 'utf8')
    .digest('hex');

  if (aiNarrativeCache.has(fingerprint)) {
    return { aiSummary: aiNarrativeCache.get(fingerprint), aiStatus: 'cached' };
  }

  const timeoutMs = Math.min(env.sarvamAnalysisTimeoutMs || 12000, 12000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const systemPrompt =
    'You are an objective communication coach. Summarize the provided deterministic analytics JSON into 2-3 concise, encouraging sentences. Rules: (1) Only cite numbers present in the JSON; never invent statistics. (2) Never claim practice caused score improvements; use observational wording ("coincides with"). (3) Respond in English if language is "All Languages", otherwise respond in natural ' +
    languageName +
    ' (or clear English if technical terms require it). Return ONLY plain text (no markdown bullets, no JSON).';

  try {
    const response = await fetchImpl(env.sarvamChatApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-subscription-key': env.sarvamApiKey,
      },
      body: JSON.stringify({
        model: env.sarvamAnalysisModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: JSON.stringify(compactStats) },
        ],
        temperature: 0.2,
        max_tokens: 220,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { aiSummary: null, aiStatus: 'fallback' };
    }

    const data = await response.json();
    const content = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!content) {
      return { aiSummary: null, aiStatus: 'fallback' };
    }

    if (aiNarrativeCache.size >= MAX_AI_CACHE_ENTRIES) {
      const oldestKey = aiNarrativeCache.keys().next().value;
      aiNarrativeCache.delete(oldestKey);
    }
    aiNarrativeCache.set(fingerprint, content);
    return { aiSummary: content, aiStatus: 'ready' };
  } catch {
    return { aiSummary: null, aiStatus: 'fallback' };
  } finally {
    clearTimeout(timer);
  }
};

export const getCommunicationIntelligenceForUser = async (
  userId,
  { language = 'all', includeAi = true, fetchImpl = fetch } = {}
) => {
  const requestedLang = String(language || 'all').trim();
  if (requestedLang !== 'all' && !TEST_LANGUAGES.includes(requestedLang)) {
    throw createHttpError(
      400,
      'INVALID_LANGUAGE',
      `Unsupported language filter "${requestedLang}".`
    );
  }

  const [testRows, recordRows] = await Promise.all([
    prisma.testAssessment.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        language: true,
        proficiency: true,
        category: true,
        status: true,
        overallScore: true,
        skillScores: true,
        createdAt: true,
        endedAt: true,
      },
    }),
    prisma.interviewSession.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        category: true,
        status: true,
        durationSeconds: true,
        createdAt: true,
        transcription: { select: { languageCode: true } },
        report: {
          select: {
            overallScore: true,
            grammarScore: true,
            vocabularyScore: true,
            clarityScore: true,
            relevanceCatScore: true,
            structureScore: true,
            completenessScore: true,
          },
        },
      },
    }),
  ]);

  const completedTests = testRows.filter(
    (a) => a.status === 'COMPLETED' && typeof a.overallScore === 'number'
  );

  // Available languages from actual persisted Test assessments
  const langCounts = new Map();
  for (const a of completedTests) {
    langCounts.set(a.language, (langCounts.get(a.language) || 0) + 1);
  }
  const availableLanguages = [...langCounts.entries()]
    .map(([code, count]) => ({
      code,
      name: getLanguageName(code),
      count,
    }))
    .sort((a, b) => b.count - a.count);

  const assessmentsForScope =
    requestedLang === 'all'
      ? completedTests
      : completedTests.filter((a) => a.language === requestedLang);

  // Never compare scores across languages: generate insights per language
  const insights = [];
  const langsToAnalyze =
    requestedLang === 'all'
      ? availableLanguages.map((l) => l.code)
      : [requestedLang];

  for (const code of langsToAnalyze) {
    const langTests = completedTests.filter((a) => a.language === code);
    insights.push(...buildLanguageScopedInsights(langTests, code));
  }

  // Strengths & weaknesses: if 'all' is selected and user has multiple languages,
  // scope to primary (most-practiced) language when >1 language exists so we don't mix scales,
  // or keep single language if only 1 exists.
  const activeLanguage =
    requestedLang !== 'all'
      ? requestedLang
      : availableLanguages[0]?.code || 'en-IN';
  const swScope =
    requestedLang !== 'all'
      ? assessmentsForScope
      : completedTests.filter((a) => a.language === activeLanguage);

  const strengthWeakness = buildStrengthsAndWeaknesses(swScope);

  const recordForScope =
    requestedLang === 'all'
      ? recordRows
      : recordRows.filter(
          (r) => (r.transcription?.languageCode || 'en-IN') === requestedLang
        );

  const practiceVsPerformance = buildPracticeVsPerformance(
    recordForScope,
    assessmentsForScope
  );

  const nextAction = buildNextAction({
    selectedLanguage: requestedLang,
    activeLanguage,
    assessmentsForScope,
    recordSessions: recordForScope,
    weaknesses: strengthWeakness.weaknesses,
  });

  let aiSummary = null;
  let aiStatus = 'skipped';
  if (
    includeAi &&
    (assessmentsForScope.length >= 2 ||
      (assessmentsForScope.length >= 1 &&
        practiceVsPerformance.totalCompletedPractice >= 1))
  ) {
    const aiRes = await synthesizeAiSummaryWithSarvam(
      {
        languageCode: requestedLang === 'all' ? 'en-IN' : requestedLang,
        languageName:
          requestedLang === 'all'
            ? 'All Languages'
            : getLanguageName(requestedLang),
        insights,
        strengths: strengthWeakness.strengths,
        weaknesses: strengthWeakness.weaknesses,
        practiceVsPerformance,
        nextAction,
      },
      fetchImpl
    );
    aiSummary = aiRes.aiSummary;
    aiStatus = aiRes.aiStatus;
  }

  return {
    selectedLanguage: requestedLang,
    activeLanguage,
    activeLanguageName: getLanguageName(activeLanguage),
    availableLanguages,
    insights,
    aiSummary,
    aiStatus,
    strengthWeakness,
    practiceVsPerformance,
    nextAction,
  };
};
