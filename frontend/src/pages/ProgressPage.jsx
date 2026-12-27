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
  const mistakeCounts = useMemo(() => computeMistakeCounts([]), []);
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
        description="Track your real speaking attempts, observed issue counts, and feedback scores across this session."
        action={
          <StatusBadge tone={history.length > 0 ? 'success' : 'neutral'}>
            {history.length > 0 ? 'Live Session Data' : 'No Attempts Yet'}
          </StatusBadge>
        }
      />

      {history.length === 0 ? (
        <ProgressEmptyState />
      ) : (
        <>
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-secondary">
            <Info
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              Showing real attempts recorded in this browser session. Sessions
              are stored in memory only until database persistence is added.
            </p>
          </div>

          <ProgressOverview overview={overview} />
          <LearningTrendsSection trends={trends} />
          <RecurringMistakesSection mistakes={[]} counts={mistakeCounts} />
          <ImprovementHistorySection
            history={newestFirstHistory}
            onOpenReport={handleOpenReport}
          />
        </>
      )}
    </div>
  );
}
