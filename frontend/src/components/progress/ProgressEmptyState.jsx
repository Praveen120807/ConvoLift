import { Link } from 'react-router-dom';
import { Mic, TrendingUp } from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';

export function ProgressEmptyState() {
  return (
    <Card padding="lg" className="text-center">
      <div className="mx-auto flex max-w-md flex-col items-center py-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-border bg-accent-soft text-accent">
          <TrendingUp className="h-6 w-6" strokeWidth={1.75} />
        </div>

        <h2 className="mt-5 text-lg font-semibold tracking-tight text-ink">
          No practice recordings yet
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          Record your first mock interview answer to start tracking recurring
          mistakes, learning trends, and past report cards over time.
        </p>

        <Link to="/record" className="mt-6">
          <Button variant="primary" size="lg">
            <Mic className="h-4 w-4" strokeWidth={1.75} />
            Go to Record
          </Button>
        </Link>
      </div>
    </Card>
  );
}
