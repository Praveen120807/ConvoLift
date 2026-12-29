import { AlertCircle, CheckCircle2, Info, TrendingUp } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';

const STATUS_META = {
  NEEDS_PRACTICE: { label: 'Needs practice', tone: 'warning', icon: AlertCircle },
  IMPROVING: { label: 'Improving', tone: 'cyan', icon: TrendingUp },
  RESOLVED: { label: 'Appears resolved', tone: 'success', icon: CheckCircle2 },
  INSUFFICIENT_DATA: { label: 'Insufficient data', tone: 'neutral', icon: Info },
};

export function RecurringMistakesSection({
  mistakes = [],
  counts = {},
  totalSessionsAnalyzed = 0,
  hasSufficientHistory = false,
}) {
  const needsPractice = counts.needsPractice ?? 0;
  const improving = counts.improving ?? 0;
  const resolved = counts.resolved ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Recurring mistakes
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Patterns appearing across <strong>2 or more distinct sessions</strong>{' '}
            (one-time mistakes stay on their individual report).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="warning">
            {needsPractice} needs practice
          </StatusBadge>
          {improving > 0 && (
            <StatusBadge tone="cyan">{improving} improving</StatusBadge>
          )}
          <StatusBadge tone="success">{resolved} appears resolved</StatusBadge>
        </div>
      </div>

      {!hasSufficientHistory && totalSessionsAnalyzed < 3 ? (
        <Card padding="md" className="flex items-start gap-2.5 text-xs text-ink-secondary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan" strokeWidth={1.75} />
          <p className="leading-relaxed">
            {totalSessionsAnalyzed === 0
              ? 'Complete at least 2 interview reports to detect cross-session recurring patterns.'
              : `Analyzed ${totalSessionsAnalyzed} completed ${
                  totalSessionsAnalyzed === 1 ? 'report' : 'reports'
                }. Complete at least 3 reports so ConvoLift can reliably evaluate improvement trends.`}
          </p>
        </Card>
      ) : null}

      {mistakes.length === 0 ? (
        <Card padding="md" className="text-sm text-ink-secondary">
          No recurring mistakes detected across multiple sessions yet. Patterns
          only appear here when the same issue shows up in 2 or more distinct
          interview attempts.
        </Card>
      ) : (
        <div className="space-y-4">
          {mistakes.map((mistake) => {
            const meta =
              STATUS_META[mistake.status] || STATUS_META.INSUFFICIENT_DATA;
            const StatusIcon = meta.icon;

            return (
              <Card key={mistake.id} padding="md" className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone="neutral">
                        {mistake.category}
                      </StatusBadge>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {mistake.sessionsAffected} distinct{' '}
                        {mistake.sessionsAffected === 1 ? 'session' : 'sessions'}
                      </span>
                      <span aria-hidden="true" className="text-xs text-ink-muted">
                        •
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {mistake.totalOccurrences}{' '}
                        {mistake.totalOccurrences === 1
                          ? 'occurrence'
                          : 'occurrences'}
                      </span>
                      {mistake.latestOccurrence && (
                        <>
                          <span
                            aria-hidden="true"
                            className="text-xs text-ink-muted"
                          >
                            •
                          </span>
                          <span className="text-xs text-ink-muted tabular-nums">
                            Latest: {formatShortDate(mistake.latestOccurrence)}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-semibold text-ink wrap-anywhere">
                      {mistake.pattern}
                    </h3>
                  </div>

                  <StatusBadge
                    tone={meta.tone}
                    className="shrink-0 self-start gap-1"
                  >
                    <StatusIcon className="h-3.5 w-3.5" strokeWidth={2} />
                    {meta.label}
                  </StatusBadge>
                </div>

                {Array.isArray(mistake.examples) &&
                  mistake.examples.length > 0 && (
                    <div className="grid gap-2.5 md:grid-cols-3">
                      {mistake.examples.slice(0, 3).map((ex, index) => (
                        <div
                          key={`${mistake.id}-${ex.sessionId}-${index}`}
                          className="min-w-0 rounded-lg border border-border bg-canvas p-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                            <span className="font-semibold text-ink-secondary">
                              Example {index + 1}
                            </span>
                            {ex.date && (
                              <span className="tabular-nums">
                                {formatShortDate(ex.date)}
                              </span>
                            )}
                          </div>
                          {ex.original && (
                            <p className="mt-1.5 text-xs leading-snug font-medium text-ink wrap-anywhere">
                              “{ex.original}”
                            </p>
                          )}
                          {ex.note && (
                            <p className="mt-1 text-[11px] leading-relaxed text-ink-muted wrap-anywhere">
                              {ex.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
