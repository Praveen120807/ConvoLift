import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export function LearningTrendsSection({ trends = [] }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Learning trends
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Observed issue counts per recording (lower is better). No arbitrary
            percentage scores.
          </p>
        </div>
        <StatusBadge tone="neutral">Observed counts</StatusBadge>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {trends.map((series) => {
          const maxValue = Math.max(1, ...series.points.map((p) => p.value));
          const isImproving = series.direction === 'improving';

          return (
            <Card key={series.id} padding="md" className="flex flex-col gap-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">
                    {series.label}
                  </h3>
                  <StatusBadge tone={isImproving ? 'success' : 'neutral'}>
                    {isImproving ? 'Improving' : 'Steady'}
                  </StatusBadge>
                </div>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {series.description}
                </p>
              </div>

              {/* Clean Proportional Bar Trend */}
              <div
                className="flex h-28 items-end gap-2 rounded-lg border border-border bg-canvas/70 px-3 pt-4 pb-2"
                role="img"
                aria-label={`${series.label} trend from ${series.first} to ${series.latest} ${series.unit}`}
              >
                {series.points.map((point, index) => {
                  const heightPercent = Math.max(
                    12,
                    Math.round((point.value / maxValue) * 100)
                  );
                  const isLatest = index === series.points.length - 1;

                  return (
                    <div
                      key={point.id}
                      className="flex flex-1 flex-col items-center justify-end gap-1.5"
                    >
                      <span className="text-[11px] font-medium text-ink-secondary tabular-nums">
                        {point.value}
                      </span>
                      <div className="flex h-16 w-full items-end">
                        <div
                          title={`${point.title} (${formatShortDate(point.date)}): ${point.value}`}
                          className={cn(
                            'w-full rounded-t-md transition-all',
                            isLatest ? 'bg-accent' : 'bg-ink/20'
                          )}
                          style={{ height: `${heightPercent}%` }}
                        />
                      </div>
                      <span className="text-[10px] text-ink-muted tabular-nums">
                        {formatShortDate(point.date).split(' ')[1]}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                <span className="font-medium text-ink">
                  {series.summaryText}
                </span>
                <span className="text-ink-muted">{series.unit}</span>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
