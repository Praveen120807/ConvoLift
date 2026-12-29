import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Award, ClipboardCheck, Info, Loader2, Mic } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { cn } from '../utils/cn';
import { ProgressOverview } from '../components/progress/ProgressOverview';
import { LearningTrendsSection } from '../components/progress/LearningTrendsSection';
import { RecurringMistakesSection } from '../components/progress/RecurringMistakesSection';
import { ImprovementHistorySection } from '../components/progress/ImprovementHistorySection';
import { ProgressEmptyState } from '../components/progress/ProgressEmptyState';
import { TestProgressSection } from '../components/progress/TestProgressSection';
import { AchievementsAndStreaksSection } from '../components/progress/AchievementsAndStreaksSection';
import {
  computeLearningTrends,
  computeMistakeCounts,
  computeProgressOverview,
  sortHistoryNewestFirst,
} from '../utils/progressCalculations';
import { useSession } from '../context/SessionContext';
import { fetchRecurringMistakes } from '../utils/progressApi';
import { fetchAchievementsAndStreaks } from '../utils/testApi';

export function ProgressPage() {
  const navigate = useNavigate();
  const {
    sessionHistory,
    openHistoryReport,
    isHydratingHistory,
    historyError,
    hydrateHistory,
  } = useSession();

  const history = sessionHistory;

  const [activeTab, setActiveTab] = useState('test'); // 'test' | 'record' | 'achievements'
  const [achievementsData, setAchievementsData] = useState(null);
  const [achievementsLoading, setAchievementsLoading] = useState(true);
  const [achievementsError, setAchievementsError] = useState(null);
  const [recurringData, setRecurringData] = useState({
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
  });

  useEffect(() => {
    let active = true;
    setAchievementsLoading(true);
    setAchievementsError(null);
    fetchAchievementsAndStreaks()
      .then((res) => {
        if (active) setAchievementsData(res);
      })
      .catch((err) => {
        if (active)
          setAchievementsError(
            err?.message || 'Could not load achievements and streaks.'
          );
      })
      .finally(() => {
        if (active) setAchievementsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [history.length]);

  useEffect(() => {
    let active = true;
    fetchRecurringMistakes()
      .then((data) => {
        if (!active || !data) return;
        setRecurringData({
          totalSessionsAnalyzed: data.totalSessionsAnalyzed ?? 0,
          hasSufficientHistory: Boolean(data.hasSufficientHistory),
          counts: data.counts ?? {},
          recurringMistakes: Array.isArray(data.recurringMistakes)
            ? data.recurringMistakes
            : [],
        });
      })
      .catch(() => {
        // Non-blocking: Progress overview & history still render cleanly
      });
    return () => {
      active = false;
    };
  }, [history.length]);

  const overview = useMemo(() => computeProgressOverview(history), [history]);
  const trends = useMemo(() => computeLearningTrends(history), [history]);
  const mistakeCounts = useMemo(
    () =>
      recurringData.counts?.totalRecurring > 0
        ? recurringData.counts
        : computeMistakeCounts([]),
    [recurringData.counts]
  );
  const newestFirstHistory = useMemo(
    () => sortHistoryNewestFirst(history),
    [history]
  );

  const handleOpenReport = (historyItem) => {
    openHistoryReport(historyItem);
    navigate(
      historyItem?.sessionId ? `/report/${historyItem.sessionId}` : '/report'
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Communication Growth Dashboard"
        title="Progress"
        description="Track formal Test assessments and Record speaking practice separately with real database-backed analytics."
        action={
          <StatusBadge
            tone={
              isHydratingHistory
                ? 'accent'
                : history.length > 0
                  ? 'success'
                  : 'neutral'
            }
          >
            {isHydratingHistory
              ? 'Loading…'
              : 'Synced with Database'}
          </StatusBadge>
        }
      />

      {/* Separate Assessment (Test) vs Practice (Record) Switcher */}
      <div
        role="tablist"
        aria-label="Progress category tabs"
        className="inline-flex flex-wrap gap-1.5 rounded-xl border border-border bg-surface p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'test'}
          onClick={() => setActiveTab('test')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all',
            activeTab === 'test'
              ? 'bg-accent-soft text-ink border border-accent-border/45'
              : 'text-ink-secondary hover:text-ink border border-transparent'
          )}
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-cyan" />
          Test Assessments
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'record'}
          onClick={() => setActiveTab('record')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all',
            activeTab === 'record'
              ? 'bg-accent-soft text-ink border border-accent-border/45'
              : 'text-ink-secondary hover:text-ink border border-transparent'
          )}
        >
          <Mic className="h-3.5 w-3.5 text-accent" />
          Record Practice ({history.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'achievements'}
          onClick={() => setActiveTab('achievements')}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all',
            activeTab === 'achievements'
              ? 'bg-accent-soft text-ink border border-accent-border/45'
              : 'text-ink-secondary hover:text-ink border border-transparent'
          )}
        >
          <Award className="h-3.5 w-3.5 text-success" />
          Milestones &amp; Streaks
          {achievementsData?.summary
            ? ` (${achievementsData.summary.totalEarned}/${achievementsData.summary.totalAvailable})`
            : ''}
        </button>
      </div>

      {activeTab === 'test' ? (
        <TestProgressSection />
      ) : activeTab === 'achievements' ? (
        <AchievementsAndStreaksSection
          data={achievementsData}
          loading={achievementsLoading}
          error={achievementsError}
        />
      ) : (
        <div className="space-y-8">

      {historyError && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5 text-xs text-ink">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              strokeWidth={2}
            />
            <span>{historyError}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={hydrateHistory}>
            Retry
          </Button>
        </div>
      )}

      {isHydratingHistory && history.length === 0 ? (
        <Card
          padding="lg"
          className="flex items-center justify-center gap-2.5 py-14 text-sm text-ink-secondary"
        >
          <Loader2
            className="h-4 w-4 animate-spin text-accent"
            strokeWidth={2}
          />
          <span>Loading your interview history…</span>
        </Card>
      ) : history.length === 0 ? (
        <ProgressEmptyState />
      ) : (
        <>
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-secondary">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              Showing your persisted interview attempts from Neon PostgreSQL.
              Click any session to reopen its full report.
            </p>
          </div>

          <ProgressOverview overview={overview} />
          <LearningTrendsSection trends={trends} />
          <RecurringMistakesSection
            mistakes={recurringData.recurringMistakes}
            counts={mistakeCounts}
            totalSessionsAnalyzed={recurringData.totalSessionsAnalyzed}
            hasSufficientHistory={recurringData.hasSufficientHistory}
          />
          <ImprovementHistorySection
            history={newestFirstHistory}
            onOpenReport={handleOpenReport}
          />
        </>
      )}
        </div>
      )}
    </div>
  );
}
