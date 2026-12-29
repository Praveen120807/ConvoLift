import { prisma } from '../config/prisma.js';
import { LANGUAGE_BY_CODE } from '../config/languages.js';

const NINE_DIMENSION_KEYS = [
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

const IMPROVEMENT_MIN_ASSESSMENTS = 3;
const IMPROVEMENT_MIN_GAIN = 5;

export const ACHIEVEMENT_CATALOG = [
  // Assessment
  {
    key: 'first_assessment',
    category: 'assessment',
    title: 'First Assessment',
    description: 'Complete your first formal Test assessment.',
    target: 1,
    unit: 'tests',
  },
  {
    key: 'getting_started',
    category: 'assessment',
    title: 'Getting Started',
    description: 'Complete three formal Test assessments.',
    target: 3,
    unit: 'tests',
  },
  {
    key: 'consistent_performer',
    category: 'assessment',
    title: 'Consistent Performer',
    description: 'Complete five formal Test assessments.',
    target: 5,
    unit: 'tests',
  },
  {
    key: 'assessment_expert',
    category: 'assessment',
    title: 'Assessment Expert',
    description: 'Complete ten formal Test assessments.',
    target: 10,
    unit: 'tests',
  },
  // Practice
  {
    key: 'first_practice',
    category: 'practice',
    title: 'First Practice',
    description: 'Complete your first Record practice session.',
    target: 1,
    unit: 'sessions',
  },
  {
    key: 'practice_regular',
    category: 'practice',
    title: 'Practice Regular',
    description: 'Complete five Record practice sessions.',
    target: 5,
    unit: 'sessions',
  },
  {
    key: 'dedicated_learner',
    category: 'practice',
    title: 'Dedicated Learner',
    description: 'Complete ten Record practice sessions.',
    target: 10,
    unit: 'sessions',
  },
  // Improvement
  {
    key: 'first_improvement',
    category: 'improvement',
    title: 'First Improvement',
    description:
      'Demonstrate measurable improvement (+5 pts) in a communication skill across 3+ tests in the same language.',
    target: 1,
    unit: 'skills',
  },
  {
    key: 'grammar_growth',
    category: 'improvement',
    title: 'Grammar Growth',
    description:
      'Demonstrate measurable grammar improvement (+5 pts) across 3+ tests in the same language.',
    target: 1,
    unit: 'milestone',
  },
  {
    key: 'fluency_builder',
    category: 'improvement',
    title: 'Fluency Builder',
    description:
      'Demonstrate measurable fluency improvement (+5 pts) across 3+ tests in the same language.',
    target: 1,
    unit: 'milestone',
  },
  {
    key: 'communication_growth',
    category: 'improvement',
    title: 'Communication Growth',
    description:
      'Improve (+5 pts) across multiple communication dimensions within the same language (3+ tests).',
    target: 2,
    unit: 'skills',
  },
  // Multilingual
  {
    key: 'multilingual_learner',
    category: 'multilingual',
    title: 'Multilingual Learner',
    description: 'Complete Test assessments in two different languages.',
    target: 2,
    unit: 'languages',
  },
  {
    key: 'language_explorer',
    category: 'multilingual',
    title: 'Language Explorer',
    description: 'Complete Test assessments in three different languages.',
    target: 3,
    unit: 'languages',
  },
  {
    key: 'polyglot_progress',
    category: 'multilingual',
    title: 'Polyglot Progress',
    description: 'Complete Test assessments in five different languages.',
    target: 5,
    unit: 'languages',
  },
];

export const normalizeTimeZone = (rawTz) => {
  const candidate = String(rawTz || '').trim();
  if (!candidate) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'UTC';
  }
};

export const toLocalDateKey = (dateInput, timeZone = 'UTC') => {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
};

const dateKeyToEpochDay = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

const epochDayToDateKey = (epochDay) => {
  const d = new Date(epochDay * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Computes timezone-aware Communication Practice Streak & 28-day activity calendar
 * strictly from completed Record sessions and completed Test assessments.
 */
export const computeStreakAndCalendar = ({
  completedRecord,
  completedTests,
  timeZone = 'UTC',
  now = new Date(),
}) => {
  const tz = normalizeTimeZone(timeZone);
  const dayMap = new Map(); // dateKey -> { recordCount, testCount }

  const addActivity = (dateVal, type) => {
    if (!dateVal) return;
    const key = toLocalDateKey(dateVal, tz);
    if (!dayMap.has(key)) {
      dayMap.set(key, { recordCount: 0, testCount: 0 });
    }
    const entry = dayMap.get(key);
    if (type === 'record') entry.recordCount += 1;
    else entry.testCount += 1;
  };

  for (const s of completedRecord) addActivity(s.createdAt, 'record');
  for (const a of completedTests) addActivity(a.endedAt || a.createdAt, 'test');

  const sortedEpochDays = [...dayMap.keys()]
    .map(dateKeyToEpochDay)
    .sort((a, b) => a - b);

  const activeSet = new Set(sortedEpochDays);
  const todayKey = toLocalDateKey(now, tz);
  const todayEpoch = dateKeyToEpochDay(todayKey);

  // Current streak: starts from today if active, otherwise yesterday if active
  let currentStreak = 0;
  let cursor = activeSet.has(todayEpoch)
    ? todayEpoch
    : activeSet.has(todayEpoch - 1)
      ? todayEpoch - 1
      : null;

  while (cursor !== null && activeSet.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  // Longest streak across all active days
  let longestStreak = 0;
  let run = 0;
  let prev = null;
  for (const day of sortedEpochDays) {
    if (prev !== null && day === prev + 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = day;
  }

  // Recent 28-day activity calendar (oldest -> newest)
  const calendar = [];
  for (let offset = 27; offset >= 0; offset -= 1) {
    const epochDay = todayEpoch - offset;
    const dateKey = epochDayToDateKey(epochDay);
    const counts = dayMap.get(dateKey) || { recordCount: 0, testCount: 0 };
    const total = counts.recordCount + counts.testCount;
    calendar.push({
      date: dateKey,
      recordCount: counts.recordCount,
      testCount: counts.testCount,
      count: total,
      active: total > 0,
      isToday: offset === 0,
    });
  }

  return {
    timeZone: tz,
    currentStreak,
    longestStreak,
    totalActiveDays: dayMap.size,
    calendar,
  };
};

/**
 * Evaluates measurable skill improvement per language (>= 3 completed tests in same language,
 * net gain >= +5 points from baseline to latest) so insignificant fluctuations never unlock badges.
 */
const evaluateSkillImprovements = (completedTests) => {
  const byLanguage = new Map();
  for (const a of completedTests) {
    if (!byLanguage.has(a.language)) byLanguage.set(a.language, []);
    byLanguage.get(a.language).push(a);
  }

  const improvedDimsOverall = new Set();
  let maxDimsImprovedInOneLang = 0;
  let bestMultiDimInfo = null;
  let grammarGrowthInfo = null;
  let fluencyBuilderInfo = null;
  let firstImprovementInfo = null;

  for (const [lang, list] of byLanguage.entries()) {
    if (list.length < IMPROVEMENT_MIN_ASSESSMENTS) continue;

    const langName = LANGUAGE_BY_CODE.get(lang)?.name || lang;
    const dimsImprovedInLang = [];

    for (const dimKey of NINE_DIMENSION_KEYS) {
      const points = [];
      for (const a of list) {
        const score = a.skillScores?.[dimKey]?.score;
        if (typeof score === 'number' && Number.isFinite(score)) {
          points.push({ score, date: a.endedAt || a.createdAt });
        }
      }
      if (points.length < IMPROVEMENT_MIN_ASSESSMENTS) continue;

      const firstScore = points[0].score;
      const latestScore = points[points.length - 1].score;
      const gain = Math.round(latestScore - firstScore);

      if (gain >= IMPROVEMENT_MIN_GAIN) {
        improvedDimsOverall.add(dimKey);
        dimsImprovedInLang.push({ dimKey, gain, firstScore, latestScore });

        const info = {
          language: lang,
          languageName: langName,
          dimension: dimKey,
          gain,
          from: firstScore,
          to: latestScore,
          unlockedDate: points[points.length - 1].date,
        };

        if (!firstImprovementInfo) firstImprovementInfo = info;
        if (dimKey === 'grammar' && !grammarGrowthInfo) grammarGrowthInfo = info;
        if (dimKey === 'fluency' && !fluencyBuilderInfo) fluencyBuilderInfo = info;
      }
    }

    if (dimsImprovedInLang.length > maxDimsImprovedInOneLang) {
      maxDimsImprovedInOneLang = dimsImprovedInLang.length;
      if (dimsImprovedInLang.length >= 2) {
        bestMultiDimInfo = {
          language: lang,
          languageName: langName,
          dimensions: dimsImprovedInLang.map((d) => d.dimKey),
          count: dimsImprovedInLang.length,
        };
      }
    }
  }

  return {
    improvedCount: improvedDimsOverall.size,
    maxDimsImprovedInOneLang,
    firstImprovementInfo,
    grammarGrowthInfo,
    fluencyBuilderInfo,
    bestMultiDimInfo,
  };
};

/**
 * Evaluates all 14 achievements, safely persists any newly unlocked ones (duplicate-safe),
 * and returns achievements, milestone progress, and timezone-aware streak data.
 */
export const getAchievementsAndStreaksForUser = async (
  userId,
  { timeZone = 'UTC', now = new Date() } = {}
) => {
  const [testRows, recordRows, existingRows] = await Promise.all([
    prisma.testAssessment.findMany({
      where: { userId, status: 'COMPLETED' },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        language: true,
        overallScore: true,
        skillScores: true,
        createdAt: true,
        endedAt: true,
      },
    }),
    prisma.interviewSession.findMany({
      where: { userId, status: 'COMPLETED' },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        category: true,
        createdAt: true,
      },
    }),
    prisma.userAchievement.findMany({
      where: { userId },
      orderBy: { unlockedAt: 'desc' },
    }),
  ]);

  const completedTests = testRows.filter(
    (a) => typeof a.overallScore === 'number'
  );
  const completedRecord = recordRows;
  const distinctLanguages = new Set(completedTests.map((a) => a.language));
  const improvement = evaluateSkillImprovements(completedTests);

  const testCount = completedTests.length;
  const recordCount = completedRecord.length;
  const langCount = distinctLanguages.size;

  const evaluations = {
    first_assessment: {
      current: Math.min(testCount, 1),
      unlocked: testCount >= 1,
      unlockedAtHint: completedTests[0]?.endedAt || completedTests[0]?.createdAt,
      meta: { count: testCount },
    },
    getting_started: {
      current: Math.min(testCount, 3),
      unlocked: testCount >= 3,
      unlockedAtHint: completedTests[2]?.endedAt || completedTests[2]?.createdAt,
      meta: { count: testCount },
    },
    consistent_performer: {
      current: Math.min(testCount, 5),
      unlocked: testCount >= 5,
      unlockedAtHint: completedTests[4]?.endedAt || completedTests[4]?.createdAt,
      meta: { count: testCount },
    },
    assessment_expert: {
      current: Math.min(testCount, 10),
      unlocked: testCount >= 10,
      unlockedAtHint: completedTests[9]?.endedAt || completedTests[9]?.createdAt,
      meta: { count: testCount },
    },
    first_practice: {
      current: Math.min(recordCount, 1),
      unlocked: recordCount >= 1,
      unlockedAtHint: completedRecord[0]?.createdAt,
      meta: { count: recordCount },
    },
    practice_regular: {
      current: Math.min(recordCount, 5),
      unlocked: recordCount >= 5,
      unlockedAtHint: completedRecord[4]?.createdAt,
      meta: { count: recordCount },
    },
    dedicated_learner: {
      current: Math.min(recordCount, 10),
      unlocked: recordCount >= 10,
      unlockedAtHint: completedRecord[9]?.createdAt,
      meta: { count: recordCount },
    },
    first_improvement: {
      current: improvement.firstImprovementInfo ? 1 : 0,
      unlocked: Boolean(improvement.firstImprovementInfo),
      unlockedAtHint: improvement.firstImprovementInfo?.unlockedDate,
      meta: improvement.firstImprovementInfo || {},
    },
    grammar_growth: {
      current: improvement.grammarGrowthInfo ? 1 : 0,
      unlocked: Boolean(improvement.grammarGrowthInfo),
      unlockedAtHint: improvement.grammarGrowthInfo?.unlockedDate,
      meta: improvement.grammarGrowthInfo || {},
    },
    fluency_builder: {
      current: improvement.fluencyBuilderInfo ? 1 : 0,
      unlocked: Boolean(improvement.fluencyBuilderInfo),
      unlockedAtHint: improvement.fluencyBuilderInfo?.unlockedDate,
      meta: improvement.fluencyBuilderInfo || {},
    },
    communication_growth: {
      current: Math.min(improvement.maxDimsImprovedInOneLang, 2),
      unlocked: Boolean(improvement.bestMultiDimInfo),
      unlockedAtHint: now,
      meta: improvement.bestMultiDimInfo || {},
    },
    multilingual_learner: {
      current: Math.min(langCount, 2),
      unlocked: langCount >= 2,
      unlockedAtHint: now,
      meta: { languages: [...distinctLanguages] },
    },
    language_explorer: {
      current: Math.min(langCount, 3),
      unlocked: langCount >= 3,
      unlockedAtHint: now,
      meta: { languages: [...distinctLanguages] },
    },
    polyglot_progress: {
      current: Math.min(langCount, 5),
      unlocked: langCount >= 5,
      unlockedAtHint: now,
      meta: { languages: [...distinctLanguages] },
    },
  };

  const existingByKey = new Map(existingRows.map((r) => [r.achievementKey, r]));
  const toInsert = [];
  const newlyUnlockedKeys = [];

  for (const def of ACHIEVEMENT_CATALOG) {
    const ev = evaluations[def.key];
    if (ev?.unlocked && !existingByKey.has(def.key)) {
      toInsert.push({
        userId,
        achievementKey: def.key,
        category: def.category,
        unlockedAt: ev.unlockedAtHint ? new Date(ev.unlockedAtHint) : now,
        metadata: ev.meta || {},
      });
      newlyUnlockedKeys.push(def.key);
    }
  }

  if (toInsert.length > 0) {
    await prisma.userAchievement.createMany({
      data: toInsert,
      skipDuplicates: true,
    });
  }

  const finalRows =
    toInsert.length > 0
      ? await prisma.userAchievement.findMany({
          where: { userId },
          orderBy: { unlockedAt: 'desc' },
        })
      : existingRows;

  const unlockedMap = new Map(finalRows.map((r) => [r.achievementKey, r]));
  const newlySet = new Set(newlyUnlockedKeys);

  const achievements = ACHIEVEMENT_CATALOG.map((def) => {
    const ev = evaluations[def.key];
    const persisted = unlockedMap.get(def.key) || null;
    const isUnlocked = Boolean(persisted);
    const current = isUnlocked ? def.target : ev.current;
    const percent = Math.min(100, Math.round((current / def.target) * 100));

    return {
      key: def.key,
      category: def.category,
      title: def.title,
      description: def.description,
      target: def.target,
      unit: def.unit,
      current,
      percent,
      unlocked: isUnlocked,
      newlyUnlocked: newlySet.has(def.key),
      unlockedAt: persisted ? persisted.unlockedAt : null,
      metadata: persisted ? persisted.metadata : null,
    };
  });

  const unlockedList = achievements
    .filter((a) => a.unlocked)
    .sort((a, b) => new Date(b.unlockedAt) - new Date(a.unlockedAt));

  const lockedList = achievements.filter((a) => !a.unlocked);
  const nextMilestone =
    lockedList.length > 0
      ? [...lockedList].sort((a, b) => b.percent - a.percent || a.target - b.target)[0]
      : null;

  const streak = computeStreakAndCalendar({
    completedRecord,
    completedTests,
    timeZone,
    now,
  });

  return {
    summary: {
      totalEarned: unlockedList.length,
      totalAvailable: achievements.length,
      completionPercent: Math.round(
        (unlockedList.length / achievements.length) * 100
      ),
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays: streak.totalActiveDays,
    },
    nextMilestone,
    recentlyUnlocked: unlockedList.slice(0, 3),
    newlyUnlockedKeys,
    achievements,
    streak,
  };
};
