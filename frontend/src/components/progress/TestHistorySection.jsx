import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Filter } from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { formatDuration, formatShortDate } from '../../utils/formatters';

export function TestHistorySection({ assessments = [] }) {
  const navigate = useNavigate();
  const [langFilter, setLangFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const languageOptions = useMemo(() => {
    const map = new Map();
    for (const a of assessments) {
      if (a.language && !map.has(a.language)) {
        map.set(a.language, a.languageName || a.language);
      }
    }
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [assessments]);

  const categoryOptions = useMemo(() => {
    return Array.from(new Set(assessments.map((a) => a.category).filter(Boolean)));
  }, [assessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (langFilter !== 'ALL' && a.language !== langFilter) return false;
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      return true;
    });
  }, [assessments, langFilter, categoryFilter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-ink">
            Assessment History
          </h3>
          <p className="text-xs text-ink-secondary">
            Filter completed and in-progress Test assessments by language or category.
          </p>
        </div>

        {assessments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-ink-muted" />
            <select
              aria-label="Filter assessment history by language"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
            >
              <option value="ALL">All languages</option>
              {languageOptions.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter assessment history by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
            >
              <option value="ALL">All categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card padding="md" className="text-xs text-ink-secondary">
          {assessments.length === 0
            ? 'No Test assessments recorded yet.'
            : 'No Test assessments match the selected filters.'}
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((a) => (
            <Card
              key={a.id}
              padding="md"
              className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {a.category}
                  </span>
                  <StatusBadge tone={a.status === 'COMPLETED' ? 'success' : 'accent'}>
                    {a.status}
                  </StatusBadge>
                  <StatusBadge tone="neutral">{a.languageName || a.language}</StatusBadge>
                  {a.proficiency && (
                    <StatusBadge tone="cyan">{a.proficiency}</StatusBadge>
                  )}
                </div>
                <p className="text-xs text-ink-muted tabular-nums">
                  {formatShortDate(a.endedAt || a.createdAt)} · Duration: {formatDuration(a.elapsedSeconds || 0)} ({a.durationMinutes}m planned)
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-sm font-semibold text-ink tabular-nums">
                  {typeof a.overallScore === 'number' ? `${a.overallScore}/100` : '—'}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => navigate(`/test/${a.id}`)}
                >
                  {a.status === 'COMPLETED' ? 'View Report' : 'Resume'}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
