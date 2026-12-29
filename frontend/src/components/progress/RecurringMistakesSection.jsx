import { CheckCircle2, AlertCircle } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export function RecurringMistakesSection({ mistakes = [], counts }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Recurring mistakes
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Patterns spotted across multiple practice recordings and how they
            changed over time.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge tone="success">
            {counts.resolved} appears resolved
          </StatusBadge>
          <StatusBadge tone="warning">
            {counts.needsPractice} needs practice
          </StatusBadge>
        </div>
      </div>

      <div className="space-y-4">
        {mistakes.map((mistake) => {
          const isResolved = mistake.status === 'resolved';
          const StatusIcon = isResolved ? CheckCircle2 : AlertCircle;

          return (
            <Card key={mistake.id} padding="md" className="space-y-4">
              {/* Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="neutral">{mistake.category}</StatusBadge>
                    <span className="text-xs text-ink-muted tabular-nums">
                      Detected {mistake.detectedCount}{' '}
                      {mistake.detectedCount === 1 ? 'time' : 'times'}
                    </span>
                    <span aria-hidden="true" className="text-xs text-ink-muted">
                      •
                    </span>
                    <span className="text-xs text-ink-muted tabular-nums">
                      Latest: {formatShortDate(mistake.latestOccurrence)}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-ink wrap-anywhere">
                    {mistake.pattern}
                  </h3>
                </div>

                <StatusBadge
                  tone={isResolved ? 'success' : 'warning'}
                  className="self-start shrink-0 gap-1"
                >
                  <StatusIcon className="h-3.5 w-3.5" strokeWidth={2} />
                  {isResolved ? 'Appears resolved' : 'Needs practice'}
                </StatusBadge>
              </div>

              {/* Attempt Progression */}
              <div className="grid gap-2.5 md:grid-cols-3">
                {mistake.attempts.map((attempt, index) => {
                  const isFinalAttempt = index === mistake.attempts.length - 1;
                  const highlightResolved = isResolved && isFinalAttempt;

                  return (
                    <div
                      key={`${mistake.id}-${attempt.label}`}
                      className={cn(
                        'min-w-0 rounded-lg border p-3',
                        highlightResolved
                          ? 'border-success/25 bg-success-soft/55'
                          : 'border-border bg-canvas'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span
                          className={cn(
                            'font-semibold',
                            highlightResolved
                              ? 'text-success'
                              : 'text-ink-secondary'
                          )}
                        >
                          {attempt.label}
                        </span>
                        <span className="tabular-nums">
                          {formatShortDate(attempt.date)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm leading-snug font-medium text-ink wrap-anywhere">
                        “{attempt.text}”
                      </p>

                      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-muted wrap-anywhere">
                        {attempt.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
