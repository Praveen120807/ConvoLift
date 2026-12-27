import { Link } from 'react-router-dom';
import { Mic, TrendingUp, AlertCircle } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { ReportSummary } from '../components/report/ReportSummary';
import { TranscriptSection } from '../components/report/TranscriptSection';
import { GrammarSection } from '../components/report/GrammarSection';
import { VocabularySection } from '../components/report/VocabularySection';
import { FillerWordsSection } from '../components/report/FillerWordsSection';
import { SuggestionsSection } from '../components/report/SuggestionsSection';
import { LATEST_REPORT } from '../data/mockData';
import { useSession } from '../context/SessionContext';

export function ReportPage() {
  const { latestSubmission, selectedHistoryItem } = useSession();

  const isViewingHistory = Boolean(selectedHistoryItem);
  const report =
    selectedHistoryItem?.report ?? latestSubmission?.report ?? LATEST_REPORT;

  const isLatestSessionReport =
    Boolean(latestSubmission) &&
    (!isViewingHistory || selectedHistoryItem.id === latestSubmission.id);
  const sessionAudio = isLatestSessionReport ? latestSubmission : null;

  if (!report) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Speaking Report Card"
          title="Report"
          description="No report data is currently available to display."
          action={<StatusBadge tone="warning">Missing Data</StatusBadge>}
        />
        <Card padding="lg" className="text-center">
          <div className="mx-auto flex max-w-md flex-col items-center py-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-warning/20 bg-warning-soft text-warning">
              <AlertCircle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              Report could not be loaded
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Record a mock interview answer or select an attempt from Progress
              to view its feedback card.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/record">
                <Button variant="primary" size="md">
                  <Mic className="h-4 w-4" strokeWidth={1.75} />
                  Go to Record
                </Button>
              </Link>
              <Link to="/progress">
                <Button variant="secondary" size="md">
                  View Progress
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const badgeText = report.liveTranscription
    ? 'Live Transcript · Placeholder Analysis'
    : isViewingHistory && !isLatestSessionReport
      ? 'Historical Mock Report'
      : latestSubmission
        ? 'Mock Report · Session Active'
        : 'Sample Mock Report';

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Speaking Report Card"
        title="Report"
        description={
          isViewingHistory
            ? `Viewing past mock report: ${report.sessionTitle}.`
            : 'Structured mock feedback showing how a completed interview answer will be reviewed once real transcription and analysis are connected.'
        }
        action={<StatusBadge tone="accent">{badgeText}</StatusBadge>}
      />

      {/* 1. Overall Summary */}
      <ReportSummary report={report} sessionAudio={sessionAudio} />

      {/* 2. Transcript */}
      <TranscriptSection
        transcript={report.transcript}
        liveTranscription={report.liveTranscription}
      />

      {/* 3. Grammar and Sentence Construction */}
      <GrammarSection issues={report.grammarIssues} />

      {/* 4. Vocabulary Improvements */}
      <VocabularySection items={report.vocabularyImprovements} />

      {/* 5. Filler Words */}
      <FillerWordsSection fillers={report.fillerWords} />

      {/* 6. Improvement Suggestions */}
      <SuggestionsSection suggestions={report.suggestions} />

      {/* 7. Bottom Navigation Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/record">
          <Button variant="secondary" size="lg" className="w-full sm:w-auto">
            <Mic className="h-4 w-4" strokeWidth={1.75} />
            Return to Record
          </Button>
        </Link>
        <Link to="/progress">
          <Button variant="primary" size="lg" className="w-full sm:w-auto">
            View Progress
            <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </Link>
      </div>
    </div>
  );
}
