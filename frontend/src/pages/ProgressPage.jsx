import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Info, Loader2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressOverview } from '../components/progress/ProgressOverview';
import { LearningTrendsSection } from '../components/progress/LearningTrendsSection';
import { RecurringMistakesSection } from '../components/progress/RecurringMistakesSection';
import { ImprovementHistorySection } from '../components/progress/ImprovementHistorySection';
import { ProgressEmptyState } from '../components/progress/ProgressEmptyState';
import { TestProgressSection } from '../components/progress/TestProgressSection';
import {
  computeLearningTrends,
  computeMistakeCounts,
  computeProgressOverview,
  sortHistoryNewestFirst,
} from '../utils/progressCalculations';
import { useSession } from '../context/SessionContext';
import { fetchRecurringMistakes } from '../utils/progressApi';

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
    <div className="space-y-10">
      <PageHeader
        eyebrow="Growth Overview"
        title="Progress"
        description="Track your real speaking attempts, observed issue counts, and feedback scores saved in your account."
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
              : history.length > 0
                ? 'Synced with Database'
                : 'No Attempts Yet'}
          </StatusBadge>
        }
      />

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

      <TestProgressSection />
    </div>
  );
}
