import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { ProgressOverview } from '../components/progress/ProgressOverview';
import { LearningTrendsSection } from '../components/progress/LearningTrendsSection';
import { RecurringMistakesSection } from '../components/progress/RecurringMistakesSection';
import { ImprovementHistorySection } from '../components/progress/ImprovementHistorySection';
import { ProgressEmptyState } from '../components/progress/ProgressEmptyState';
import { RECURRING_MISTAKES } from '../data/mockData';
import {
  computeLearningTrends,
  computeMistakeCounts,
  computeProgressOverview,
  sortHistoryNewestFirst,
} from '../utils/progressCalculations';
import { useSession } from '../context/SessionContext';

export function ProgressPage() {
  const navigate = useNavigate();
  const { sessionHistory, openHistoryReport } = useSession();

  const history = sessionHistory;

  const overview = useMemo(() => computeProgressOverview(history), [history]);
  const trends = useMemo(() => computeLearningTrends(history), [history]);
  const mistakeCounts = useMemo(
    () => computeMistakeCounts(RECURRING_MISTAKES),
    []
  );
  const newestFirstHistory = useMemo(
    () => sortHistoryNewestFirst(history),
    [history]
  );

  const handleOpenReport = (historyItem) => {
    openHistoryReport(historyItem);
    navigate('/report');
  };

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Growth Overview"
        title="Progress"
        description="Track how observed speaking patterns, recurring mistakes, and past mock interview attempts evolve over time."
        action={<StatusBadge tone="accent">Mock Progress Data</StatusBadge>}
      />

      {history.length === 0 ? (
        <ProgressEmptyState />
      ) : (
        <>
          {/* Honest Data Distinction Banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-secondary">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              This view separates{' '}
              <span className="font-medium text-ink">
                observed issue counts
              </span>{' '}
              (grammar, vocabulary, and filler words spotted per mock answer)
              from{' '}
              <span className="font-medium text-ink">
                estimated feedback scores
              </span>
              . All entries use mock data until backend storage and AI analysis
              are connected.
            </p>
          </div>

          {/* 1. Progress Overview */}
          <ProgressOverview overview={overview} />

          {/* 2. Learning Trends */}
          <LearningTrendsSection trends={trends} />

          {/* 3. Recurring Mistakes */}
          <RecurringMistakesSection
            mistakes={RECURRING_MISTAKES}
            counts={mistakeCounts}
          />

          {/* 4. Improvement History */}
          <ImprovementHistorySection
            history={newestFirstHistory}
            onOpenReport={handleOpenReport}
          />
        </>
      )}
    </div>
  );
}
