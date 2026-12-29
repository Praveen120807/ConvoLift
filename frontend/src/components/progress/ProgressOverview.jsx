import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';

export function ProgressOverview({ overview }) {
  return (
    <section className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-medium text-ink-muted">Total recordings</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink tabular-nums">
            {overview.totalRecordings}
          </p>
          <p className="mt-2 text-xs text-ink-muted">Saved in your account</p>
        </Card>

        <Card padding="md">
          <p className="text-xs font-medium text-ink-muted">
            Practice sessions completed
          </p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink tabular-nums">
            {overview.completedSessions}
          </p>
          <p className="mt-2 text-xs text-ink-muted">
            Across multiple categories
          </p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-ink-muted">
              Latest estimated score
            </p>
            <StatusBadge tone="neutral">Estimated</StatusBadge>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight text-ink">
              {overview.latestEstimatedScore}
            </span>
            <span className="text-sm text-ink-muted">/100</span>
          </div>
          <p className="mt-2 text-xs text-ink-muted tabular-nums">
            Started at {overview.firstEstimatedScore}/100 (indicative)
          </p>
        </Card>

        <Card padding="md">
          <p className="text-xs font-medium text-ink-muted">Recent activity</p>
          <p className="mt-2.5 text-lg font-semibold tracking-tight text-ink">
            {overview.latestSession
              ? formatShortDate(overview.latestSession.date)
              : '—'}
          </p>
          <p className="mt-2 truncate text-xs text-ink-muted">
            {overview.latestSession
              ? overview.latestSession.title
              : 'No recordings yet'}
          </p>
        </Card>
      </div>

      {/* Observed Trend Summary Strip */}
      <Card padding="md" className="bg-canvas/60">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-ink">
              Observed trends (first vs. latest recording)
            </p>
            <p className="text-xs text-ink-muted">
              Based on direct issue counts, separate from estimated feedback
              scores.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="success">
              Grammar: {overview.grammarTrendLabel}
            </StatusBadge>
            <StatusBadge tone="accent">
              Fillers: {overview.fillerTrendLabel}
            </StatusBadge>
          </div>
        </div>
      </Card>
    </section>
  );
}
