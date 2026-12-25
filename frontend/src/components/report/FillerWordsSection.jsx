import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';

export function FillerWordsSection({ fillers = [] }) {
  const totalCount = fillers.reduce((sum, item) => sum + item.count, 0);
  const maxCount = Math.max(1, ...fillers.map((item) => item.count));

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Filler words
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Common filler expressions spotted in the mock transcript.
          </p>
        </div>
        <StatusBadge tone="neutral" className="tabular-nums">
          {totalCount} total detected
        </StatusBadge>
      </div>

      <Card padding="md">
        {fillers.length > 0 ? (
          <div className="space-y-4">
            {fillers.map((item) => {
              const barWidth = Math.round((item.count / maxCount) * 100);
              return (
                <div key={item.word} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-ink">“{item.word}”</span>
                    <span className="text-xs font-medium text-ink-secondary tabular-nums">
                      {item.count} {item.count === 1 ? 'time' : 'times'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                    <div
                      className="h-full rounded-full bg-ink/75"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">
            No filler words listed in this mock report.
          </p>
        )}
      </Card>
    </section>
  );
}
