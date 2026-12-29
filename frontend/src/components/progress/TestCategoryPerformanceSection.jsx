import { Layers } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';

export function TestCategoryPerformanceSection({ categoryBreakdown = [] }) {
  if (categoryBreakdown.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Layers className="h-4 w-4 text-cyan" strokeWidth={1.75} />
        <div>
          <h3 className="text-base font-semibold text-ink">
            Category-wise Assessment Performance
          </h3>
          <p className="text-xs text-ink-secondary">
            Only interview categories with completed Test assessments are shown.
          </p>
        </div>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {categoryBreakdown.map((item) => (
          <Card key={item.category} padding="md" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink">
                {item.category}
              </span>
              <StatusBadge tone="cyan">
                {item.count} {item.count === 1 ? 'test' : 'tests'}
              </StatusBadge>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <span className="text-ink-muted">Avg</span>
                <p className="font-semibold text-ink">{item.averageScore}</p>
              </div>
              <div>
                <span className="text-ink-muted">Best</span>
                <p className="font-semibold text-success">{item.bestScore}</p>
              </div>
              <div>
                <span className="text-ink-muted">Latest</span>
                <p className="font-semibold text-cyan">{item.latestScore}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
