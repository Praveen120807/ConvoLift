import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';

export function FillerWordsSection({ fillers = [], fillerAnalysis = null }) {
  const items = Array.isArray(fillerAnalysis?.fillers)
    ? fillerAnalysis.fillers
    : Array.isArray(fillers)
      ? fillers
      : [];

  const totalCount =
    typeof fillerAnalysis?.totalCount === 'number'
      ? fillerAnalysis.totalCount
      : items.reduce((sum, item) => sum + (item.count || 0), 0);

  const fillerRatePercent =
    typeof fillerAnalysis?.fillerRatePercent === 'number' &&
    (fillerAnalysis?.wordCount ?? 0) > 0
      ? fillerAnalysis.fillerRatePercent
      : null;

  const maxCount = Math.max(1, ...items.map((item) => item.count || 0));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Filler words
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Conversational fillers detected deterministically from the verbatim
            transcript (context-aware to avoid literal word uses).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fillerRatePercent !== null && (
            <StatusBadge tone="neutral" className="tabular-nums">
              {fillerRatePercent}% of words
            </StatusBadge>
          )}
          <StatusBadge
            tone={totalCount > 0 ? 'warning' : 'success'}
            className="tabular-nums"
          >
            {totalCount} total detected
          </StatusBadge>
        </div>
      </div>

      <Card padding="md">
        {items.length > 0 ? (
          <div className="space-y-4">
            {items.map((item) => {
              const barWidth = Math.round(((item.count || 0) / maxCount) * 100);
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
                      className="bg-brand-gradient h-full rounded-full transition-all"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                  {Array.isArray(item.examples) && item.examples.length > 0 && (
                    <p className="text-[11px] leading-relaxed text-ink-muted wrap-anywhere">
                      Example: “{item.examples[0]}”
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">
            {fillerAnalysis
              ? 'No filler words detected in this transcript.'
              : 'No filler-word data available for this report.'}
          </p>
        )}
      </Card>
    </section>
  );
}
