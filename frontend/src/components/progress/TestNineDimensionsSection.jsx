import { useState } from 'react';
import { Award } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export function TestNineDimensionsSection({ nineDimensions = [] }) {
  const [selectedKey, setSelectedKey] = useState(
    nineDimensions[0]?.key || 'fluency'
  );

  const hasAnyScore = nineDimensions.some((d) => d.latestScore !== null);
  if (!hasAnyScore) return null;

  const activeDim =
    nineDimensions.find((d) => d.key === selectedKey) || nineDimensions[0];

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Award className="h-4 w-4 text-accent" strokeWidth={1.75} />
        <div>
          <h3 className="text-base font-semibold text-ink">
            Nine-Dimension Skill Analysis
          </h3>
          <p className="text-xs text-ink-secondary">
            Click any skill to inspect its historical trend across completed assessments. Missing scores are never treated as zero.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {nineDimensions.map((d) => {
          const isSelected = activeDim?.key === d.key;
          const deltaTone =
            typeof d.delta !== 'number'
              ? 'neutral'
              : d.delta > 0
                ? 'success'
                : d.delta < 0
                  ? 'warning'
                  : 'neutral';

          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSelectedKey(d.key)}
              className={cn(
                'rounded-xl border p-4 text-left transition-all duration-150',
                isSelected
                  ? 'border-accent bg-accent-soft/55'
                  : 'border-border bg-surface hover:border-border-strong'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-ink">{d.label}</span>
                {typeof d.delta === 'number' ? (
                  <StatusBadge tone={deltaTone}>
                    {d.delta > 0 ? `+${d.delta}` : d.delta}
                  </StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">—</StatusBadge>
                )}
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2 text-xs tabular-nums">
                <span className="text-lg font-semibold text-ink">
                  {d.latestScore !== null ? `${d.latestScore}/100` : '—'}
                </span>
                <span className="text-ink-muted">
                  Prev: {d.previousScore !== null ? `${d.previousScore}/100` : '—'}
                </span>
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="bg-brand-gradient h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${d.latestScore !== null ? Math.max(0, Math.min(100, d.latestScore)) : 0}%`,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {activeDim && (
        <Card padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-ink">
              {activeDim.label} — Historical Trend
            </h4>
            <span className="text-xs text-ink-muted tabular-nums">
              {activeDim.history.length} data {activeDim.history.length === 1 ? 'point' : 'points'}
            </span>
          </div>
          {activeDim.history.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No recorded scores available for {activeDim.label} yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {activeDim.history.map((h, i) => (
                <div
                  key={`${h.assessmentId}-${i}`}
                  className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs tabular-nums"
                >
                  <p className="font-semibold text-ink">{h.score}/100</p>
                  <p className="text-[11px] text-ink-muted">
                    {formatShortDate(h.date)} · {h.languageName}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
