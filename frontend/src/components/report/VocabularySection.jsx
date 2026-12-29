import { ArrowRight } from 'lucide-react';
import { Card } from '../Card';

export function VocabularySection({ items = [], translations = {}, targetLanguage = 'en-IN', isLive = false }) {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Vocabulary improvements
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            More precise, natural alternatives for vague or repetitive
            expressions.
          </p>
        </div>
        <span className="shrink-0 text-xs text-ink-muted tabular-nums">
          {items.length} {items.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      {items.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-3">
          {items.map((item) => (
            <Card
              key={item.id}
              padding="md"
              className="flex min-w-0 flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                    Original phrasing
                  </p>
                  <p className="mt-1 text-sm text-ink-secondary line-through decoration-border-strong wrap-anywhere">
                    “{item.original}”
                  </p>
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-accent-border bg-accent-soft/50 p-3">
                  <ArrowRight
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                    strokeWidth={2}
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium tracking-wide text-accent uppercase">
                      Try instead
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-ink wrap-anywhere">
                      {item.suggestion}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
                <p className="wrap-anywhere">{item.explanation}</p>
                {targetLanguage !== 'en-IN' && translations[item.explanation] && (
                  <p className="rounded-md bg-accent-soft/45 px-2.5 py-1.5 text-ink wrap-anywhere">
                    {translations[item.explanation]}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card padding="md" className="text-sm text-ink-secondary">
          {isLive
            ? 'No vocabulary suggestions flagged for this answer.'
            : 'No vocabulary suggestions listed in this report.'}
        </Card>
      )}
    </section>
  );
}
