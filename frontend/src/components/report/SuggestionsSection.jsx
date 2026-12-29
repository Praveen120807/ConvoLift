import { Card } from '../Card';

export function SuggestionsSection({ suggestions = [], translations = {}, targetLanguage = 'en-IN', isLive = false }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-ink">
          Suggestions for your next attempt
        </h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Focus on these three practical adjustments before recording again.
        </p>
      </div>

      {suggestions.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-3">
          {suggestions.slice(0, 3).map((item, index) => (
            <Card key={item.id} padding="md" className="min-w-0 space-y-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-canvas text-xs font-semibold text-ink tabular-nums">
                0{index + 1}
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-ink wrap-anywhere">{item.title}</h3>
                <p className="text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                  {item.detail}
                </p>
                {targetLanguage !== 'en-IN' && translations[item.detail] && (
                  <p className="rounded-md bg-accent-soft/45 px-2.5 py-1.5 text-xs leading-relaxed text-ink wrap-anywhere">
                    {translations[item.detail]}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card padding="md" className="text-sm text-ink-secondary">
          {isLive
            ? 'No recommendations returned for this answer.'
            : 'No next-attempt suggestions available for this report.'}
        </Card>
      )}
    </section>
  );
}
