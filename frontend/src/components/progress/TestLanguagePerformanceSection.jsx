import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Globe } from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export function TestLanguagePerformanceSection({ languageBreakdown = [] }) {
  const navigate = useNavigate();
  const [selectedLang, setSelectedLang] = useState(
    languageBreakdown[0]?.language || null
  );

  useEffect(() => {
    if (
      languageBreakdown.length > 0 &&
      !languageBreakdown.some((l) => l.language === selectedLang)
    ) {
      setSelectedLang(languageBreakdown[0].language);
    }
  }, [languageBreakdown, selectedLang]);

  if (languageBreakdown.length === 0) return null;

  const active =
    languageBreakdown.find((l) => l.language === selectedLang) ||
    languageBreakdown[0];

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Globe className="h-4 w-4 text-cyan" strokeWidth={1.75} />
        <div>
          <h3 className="text-base font-semibold text-ink">
            Language-wise Assessment Performance
          </h3>
          <p className="text-xs text-ink-secondary">
            Select a language to inspect its individual completed Test assessments.
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {languageBreakdown.map((item) => {
          const isSelected = active?.language === item.language;
          return (
            <button
              key={item.language}
              type="button"
              onClick={() => setSelectedLang(item.language)}
              className={cn(
                'rounded-xl border p-4 text-left transition-all duration-150',
                isSelected
                  ? 'border-accent bg-accent-soft/55'
                  : 'border-border bg-surface hover:border-border-strong'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  {item.languageName}
                </span>
                <StatusBadge tone={isSelected ? 'accent' : 'neutral'}>
                  {item.count} {item.count === 1 ? 'test' : 'tests'}
                </StatusBadge>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <span className="text-ink-muted">Avg</span>
                  <p className="font-semibold text-ink">{item.averageScore}</p>
                </div>
                <div>
                  <span className="text-ink-muted">Best</span>
                  <p className="font-semibold text-success">{item.highestScore}</p>
                </div>
                <div>
                  <span className="text-ink-muted">Latest</span>
                  <p className="font-semibold text-cyan">{item.latestScore}</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-ink-muted">
                Last test: {formatShortDate(item.lastAssessmentDate)}
              </p>
            </button>
          );
        })}
      </div>

      {active && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-ink">
              {active.languageName} Assessment History
            </h4>
            <span className="text-xs text-ink-muted tabular-nums">
              {active.assessments?.length || 0} completed
            </span>
          </div>
          <div className="divide-y divide-border">
            {(active.assessments || []).map((a) => (
              <div
                key={a.id}
                className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 text-xs">
                  <p className="font-medium text-ink">
                    {a.category} · {a.proficiency}
                  </p>
                  <p className="text-ink-muted">
                    {formatShortDate(a.endedAt || a.createdAt)} · {a.durationMinutes} min
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm font-semibold text-ink tabular-nums">
                    {a.overallScore}/100
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/test/${a.id}`)}
                  >
                    Report
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </section>
  );
}
