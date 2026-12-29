import { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Flame,
  Globe,
  Lock,
  Mic,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { cn } from '../../utils/cn';
import { formatShortDate } from '../../utils/formatters';

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'assessment', label: 'Assessment' },
  { id: 'practice', label: 'Practice' },
  { id: 'improvement', label: 'Improvement' },
  { id: 'multilingual', label: 'Multilingual' },
];

const CATEGORY_ICON = {
  assessment: Trophy,
  practice: Mic,
  improvement: TrendingUp,
  multilingual: Globe,
};

const CATEGORY_LABEL = {
  assessment: 'Assessment',
  practice: 'Practice',
  improvement: 'Improvement',
  multilingual: 'Multilingual',
};

export function AchievementsAndStreaksSection({ data, loading, error }) {
  const [categoryFilter, setCategoryFilter] = useState('all');

  const achievements = data?.achievements || [];
  const filteredAchievements = useMemo(() => {
    if (categoryFilter === 'all') return achievements;
    return achievements.filter((a) => a.category === categoryFilter);
  }, [achievements, categoryFilter]);

  if (loading && !data) {
    return (
      <Card padding="lg" className="py-12 text-center text-xs text-ink-muted">
        Loading achievements and practice streaks…
      </Card>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-warning/25 bg-warning-soft p-4 text-xs text-ink"
      >
        {error}
      </div>
    );
  }

  if (!data) return null;

  const {
    summary = {},
    nextMilestone = null,
    recentlyUnlocked = [],
    streak = { currentStreak: 0, longestStreak: 0, totalActiveDays: 0, calendar: [], timeZone: 'UTC' },
  } = data;

  return (
    <section className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
          Consistency &amp; Milestones
        </p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
          Achievements &amp; Practice Streaks
        </h2>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Milestones unlocked from completed Record practice sessions and formal Test assessments.
        </p>
      </div>

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink-muted">
              Current Streak
            </span>
            <Flame className="h-4 w-4 text-warning" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-ink">
            {summary.currentStreak ?? 0}d
          </p>
          <p className="text-[11px] text-ink-secondary">
            Consecutive active days
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink-muted">
              Longest Streak
            </span>
            <Trophy className="h-4 w-4 text-cyan" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-ink">
            {summary.longestStreak ?? 0}d
          </p>
          <p className="text-[11px] text-ink-secondary">Personal best run</p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink-muted">
              Total Active Days
            </span>
            <Calendar className="h-4 w-4 text-accent" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-ink">
            {summary.totalActiveDays ?? 0}
          </p>
          <p className="text-[11px] text-ink-secondary">
            Timezone: {streak.timeZone}
          </p>
        </Card>

        <Card padding="md" className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink-muted">
              Achievements Earned
            </span>
            <Award className="h-4 w-4 text-success" />
          </div>
          <p className="text-2xl font-semibold tracking-tight text-ink">
            {summary.totalEarned ?? 0}/{summary.totalAvailable ?? 14}
          </p>
          <p className="text-[11px] text-ink-secondary">
            {summary.completionPercent ?? 0}% completed
          </p>
        </Card>
      </div>

      {/* Next Milestone + Recent Activity Calendar */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Next Achievement to Unlock */}
        <Card padding="md" className="flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-accent" />
                <span className="text-xs font-semibold text-ink">
                  Next Achievement to Unlock
                </span>
              </div>
              {nextMilestone && (
                <StatusBadge tone="accent">
                  {CATEGORY_LABEL[nextMilestone.category] || nextMilestone.category}
                </StatusBadge>
              )}
            </div>

            {nextMilestone ? (
              <div className="space-y-2 pt-1">
                <p className="text-sm font-semibold text-ink">
                  {nextMilestone.title}
                </p>
                <p className="text-xs text-ink-secondary">
                  {nextMilestone.description}
                </p>
                <div className="space-y-1 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-ink-secondary">
                    <span>
                      Progress: {nextMilestone.current} / {nextMilestone.target}{' '}
                      {nextMilestone.unit}
                    </span>
                    <span className="font-semibold text-ink">
                      {nextMilestone.percent}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-500"
                      style={{ width: `${nextMilestone.percent}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="pt-2 text-xs text-success">
                All 14 communication milestones unlocked!
              </p>
            )}
          </div>

          {recentlyUnlocked.length > 0 && (
            <div className="border-t border-border pt-3 space-y-2">
              <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                Recently Unlocked
              </p>
              <div className="flex flex-wrap gap-2">
                {recentlyUnlocked.map((item) => (
                  <div
                    key={item.key}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border border-success/30 bg-success-soft/40 px-2.5 py-1 text-[11px] font-medium text-ink transition-all',
                      item.newlyUnlocked && 'ring-2 ring-success/50 animate-pulse'
                    )}
                  >
                    <Sparkles className="h-3 w-3 text-success" />
                    <span>{item.title}</span>
                    <span className="text-ink-muted">
                      • {formatShortDate(item.unlockedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* 28-Day Recent Activity Calendar */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-cyan" />
              <span className="text-xs font-semibold text-ink">
                Recent Activity Calendar (28 Days)
              </span>
            </div>
            <span className="text-[11px] text-ink-muted">
              Record + Test
            </span>
          </div>

          <div
            className="grid grid-cols-7 gap-2"
            role="grid"
            aria-label="28-day communication practice activity calendar"
          >
            {(streak.calendar || []).map((day) => {
              const intensity =
                day.count >= 3
                  ? 'bg-cyan border-cyan text-bg font-semibold'
                  : day.count === 2
                    ? 'bg-accent/70 border-accent text-ink font-medium'
                    : day.active
                      ? 'bg-accent-soft border-accent-border/60 text-ink'
                      : 'bg-surface-muted/60 border-border text-ink-muted';

              return (
                <div
                  key={day.date}
                  title={`${day.date}: ${day.recordCount} Record, ${day.testCount} Test`}
                  className={cn(
                    'flex h-9 flex-col items-center justify-center rounded-lg border text-[10px] transition-colors',
                    intensity,
                    day.isToday && 'ring-1 ring-ink/50'
                  )}
                >
                  <span>{day.date.slice(8)}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
            <span>Only completed sessions count toward streaks.</span>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded bg-surface-muted border border-border" />
              <span>0</span>
              <span className="h-2.5 w-2.5 rounded bg-accent-soft border border-accent-border/60" />
              <span>1</span>
              <span className="h-2.5 w-2.5 rounded bg-accent/70" />
              <span>2</span>
              <span className="h-2.5 w-2.5 rounded bg-cyan" />
              <span>3+</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Achievement Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-ink">
            All Milestones ({summary.totalEarned ?? 0}/{summary.totalAvailable ?? 14})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                  categoryFilter === tab.id
                    ? 'border-accent-border/50 bg-accent-soft text-ink'
                    : 'border-border bg-surface text-ink-secondary hover:text-ink'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAchievements.map((ach) => {
            const Icon = CATEGORY_ICON[ach.category] || Award;
            return (
              <Card
                key={ach.key}
                padding="md"
                className={cn(
                  'flex flex-col justify-between gap-3 transition-all duration-300',
                  ach.unlocked
                    ? 'border-success/35 bg-surface'
                    : 'border-border bg-surface/60 opacity-85',
                  ach.newlyUnlocked && 'ring-2 ring-success/50'
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-lg border',
                          ach.unlocked
                            ? 'border-success/30 bg-success-soft text-success'
                            : 'border-border bg-surface-muted text-ink-muted'
                        )}
                      >
                        {ach.unlocked ? (
                          <Icon className="h-4 w-4" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-ink">
                          {ach.title}
                        </p>
                        <p className="text-[10px] text-ink-muted uppercase tracking-wider">
                          {CATEGORY_LABEL[ach.category] || ach.category}
                        </p>
                      </div>
                    </div>

                    {ach.unlocked ? (
                      <StatusBadge tone="success">
                        <CheckCircle2 className="h-3 w-3" />
                        Unlocked
                      </StatusBadge>
                    ) : (
                      <StatusBadge tone="neutral">{ach.percent}%</StatusBadge>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {ach.description}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-border pt-2">
                  {ach.unlocked ? (
                    <p className="text-[11px] text-success">
                      Unlocked on {formatShortDate(ach.unlockedAt)}
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-[11px] text-ink-muted">
                        <span>
                          {ach.current} / {ach.target} {ach.unit}
                        </span>
                        <span>{ach.percent}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-accent transition-all duration-500"
                          style={{ width: `${ach.percent}%` }}
                        />
                      </div>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </section>
  );
}
