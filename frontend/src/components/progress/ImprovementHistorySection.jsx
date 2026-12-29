import { ArrowUpRight } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatDuration, formatShortDate } from '../../utils/formatters';
import { countObservedIssues } from '../../utils/progressCalculations';

export function ImprovementHistorySection({ history = [], onOpenReport }) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Improvement history
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Previous practice interview attempts saved in your account. Open any
            row to review its report card.
          </p>
        </div>
        <span className="text-xs text-ink-muted tabular-nums">
          {history.length} {history.length === 1 ? 'attempt' : 'attempts'}
        </span>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas/70 text-xs font-medium text-ink-muted">
                <th className="px-5 py-3 font-medium">Attempt</th>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">
                  Observed issues
                  <span className="block text-[10px] font-normal text-ink-muted">
                    Grammar · Vocab · Fillers
                  </span>
                </th>
                <th className="px-5 py-3 font-medium">
                  Est. score
                  <span className="block text-[10px] font-normal text-ink-muted">
                    Indicative
                  </span>
                </th>
                <th className="px-5 py-3 text-right font-medium">Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {history.map((item) => {
                const observed = item.report
                  ? countObservedIssues(item.report)
                  : item.observed;

                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-canvas/60"
                  >
                    <td className="max-w-[260px] px-5 py-3.5">
                      <div className="font-medium text-ink wrap-anywhere">
                        {item.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <StatusBadge tone="neutral">{item.category}</StatusBadge>
                        {item.isSessionRecording && (
                          <StatusBadge tone="success">This session</StatusBadge>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary tabular-nums">
                      {formatShortDate(item.date)}
                    </td>
                    <td className="px-5 py-3.5 text-ink-secondary tabular-nums">
                      {formatDuration(item.durationSeconds)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-secondary tabular-nums">
                      {observed.grammarIssues}G · {observed.vocabularyIssues}V ·{' '}
                      {observed.fillerWords}F
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-ink tabular-nums">
                      {item.estimatedScore}
                      <span className="text-xs font-normal text-ink-muted">
                        /100
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenReport(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
                      >
                        Open report
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
