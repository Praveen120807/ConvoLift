import { ArrowRight } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { ListenButton } from './ListenButton';

export function GrammarSection({ issues = [], translations = {}, targetLanguage = 'en-IN', isLive = false }) {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Grammar & sentence construction
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Compare the original phrasing against a cleaner interview-ready
            alternative.
          </p>
        </div>
        <span className="shrink-0 text-xs text-ink-muted tabular-nums">
          {issues.length} {issues.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      <div className="space-y-3">
        {issues.length > 0 ? (
          issues.map((issue, index) => (
            <Card key={issue.id} padding="md" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge tone="warning">Issue {index + 1}</StatusBadge>
              </div>

              <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                <div className="min-w-0 rounded-lg border border-border bg-canvas p-3.5">
                  <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                    Original
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary wrap-anywhere">
                    {issue.original}
                  </p>
                </div>

                <div
                  className="hidden items-center justify-center text-ink-muted md:flex"
                  aria-hidden="true"
                >
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </div>

                <div className="min-w-0 rounded-lg border border-success/20 bg-success-soft/60 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-medium tracking-wide text-success uppercase">
                      Suggested
                    </p>
                    <ListenButton text={issue.corrected} language="en-IN" />
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed font-medium text-ink wrap-anywhere">
                    {issue.corrected}
                  </p>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
                <p className="wrap-anywhere">
                  <span className="font-medium text-ink">Why: </span>
                  {issue.explanation}
                </p>
                {targetLanguage !== 'en-IN' && translations[issue.explanation] && (
                  <p className="rounded-md bg-accent-soft/45 px-2.5 py-1.5 text-ink wrap-anywhere">
                    {translations[issue.explanation]}
                  </p>
                )}
              </div>
            </Card>
          ))
        ) : (
          <Card padding="md" className="text-sm text-ink-secondary">
            {isLive
              ? 'No grammar corrections flagged for this answer.'
              : 'No grammar issues listed in this report.'}
          </Card>
        )}
      </div>
    </section>
  );
}
