import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  FileUser,
  Loader2,
  Mic,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useSession } from '../context/SessionContext';
import { formatDuration, formatShortDate } from '../utils/formatters';
import { sortHistoryNewestFirst } from '../utils/progressCalculations';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { sessionHistory, isHydratingHistory, openHistoryReport } = useSession();

  const firstName = useMemo(() => {
    const raw = (user?.name || user?.email?.split('@')[0] || 'there').trim();
    return raw.split(/\s+/)[0];
  }, [user?.email, user?.name]);

  const metrics = useMemo(() => {
    const newestFirst = sortHistoryNewestFirst(sessionHistory);
    const scored = sessionHistory.filter(
      (item) => typeof item.estimatedScore === 'number'
    );
    const averageScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, item) => sum + item.estimatedScore, 0) /
              scored.length
          )
        : null;

    const latestScored = newestFirst.find(
      (item) => typeof item.estimatedScore === 'number'
    );
    const oldestScored =
      scored.length >= 2
        ? [...scored].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
          )[0]
        : null;

    const delta =
      latestScored && oldestScored
        ? latestScored.estimatedScore - oldestScored.estimatedScore
        : null;

    return {
      totalSessions: sessionHistory.length,
      averageScore,
      latestScore: latestScored?.estimatedScore ?? null,
      delta,
      recent: newestFirst.slice(0, 4),
    };
  }, [sessionHistory]);

  const handleOpenReport = (item) => {
    openHistoryReport(item);
    navigate(item?.sessionId ? `/report/${item.sessionId}` : '/report');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ConvoLift Workspace"
        title={
          <span>
            Welcome back, <span className="text-brand-gradient">{firstName}</span>
          </span>
        }
        description="One recording identifies a mistake. Multiple recordings reveal a pattern. Track real interview attempts, sharpen weak spots, and practice with purpose."
        action={
          <Link to="/record">
            <Button variant="primary" size="md">
              <Mic className="h-4 w-4" strokeWidth={1.75} />
              New Interview
            </Button>
          </Link>
        }
      />

      {/* Real-Data KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md" className="hover:border-border-strong">
          <p className="text-xs font-medium text-ink-muted">Total Sessions</p>
          <p className="mt-2.5 text-3xl font-semibold tracking-tight text-ink tabular-nums">
            {isHydratingHistory && metrics.totalSessions === 0
              ? '—'
              : metrics.totalSessions}
          </p>
          <p className="mt-1.5 text-xs text-ink-secondary">
            Saved in your account
          </p>
        </Card>

        <Card padding="md" className="hover:border-border-strong">
          <p className="text-xs font-medium text-ink-muted">Average Score</p>
          <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight text-ink">
              {metrics.averageScore !== null ? metrics.averageScore : '—'}
            </span>
            {metrics.averageScore !== null && (
              <span className="text-sm text-ink-muted">/100</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-ink-secondary">
            {metrics.averageScore !== null
              ? 'Indicative · scored attempts'
              : 'Complete a scorable answer'}
          </p>
        </Card>

        <Card padding="md" className="hover:border-border-strong">
          <p className="text-xs font-medium text-ink-muted">Latest Score</p>
          <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
            <span className="text-3xl font-semibold tracking-tight text-ink">
              {metrics.latestScore !== null ? metrics.latestScore : '—'}
            </span>
            {metrics.latestScore !== null && (
              <span className="text-sm text-ink-muted">/100</span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-ink-secondary">
            Most recent scored report
          </p>
        </Card>

        <Card padding="md" className="hover:border-border-strong">
          <p className="text-xs font-medium text-ink-muted">Trend (First → Latest)</p>
          <div className="mt-2.5 flex items-center gap-2">
            <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {metrics.delta !== null
                ? `${metrics.delta >= 0 ? '+' : ''}${metrics.delta}`
                : '—'}
            </span>
            {metrics.delta !== null && (
              <StatusBadge tone={metrics.delta >= 0 ? 'success' : 'warning'}>
                {metrics.delta >= 0 ? 'Improving' : 'Needs focus'}
              </StatusBadge>
            )}
          </div>
          <p className="mt-1.5 text-xs text-ink-secondary">
            {metrics.delta !== null
              ? 'Points across scored attempts'
              : 'Needs 2+ scored sessions'}
          </p>
        </Card>
      </section>

      {/* Recommended Next Actions */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Recommended next actions
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Link to="/record" className="group block">
            <Card
              padding="md"
              className="flex h-full flex-col justify-between gap-4 hover:border-accent-border hover:bg-surface-subtle"
            >
              <div className="space-y-2.5">
                <div className="bg-brand-gradient flex h-9 w-9 items-center justify-center rounded-lg text-white">
                  <Mic className="h-4 w-4" strokeWidth={2} />
                </div>
                <h3 className="text-sm font-semibold text-ink">
                  Record an Interview Answer
                </h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Capture a spoken answer with live Saaras v4 transcription and
                  Sarvam 105B evaluation.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan transition-transform group-hover:translate-x-0.5">
                Open studio <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Card>
          </Link>

          <Link to="/questions" className="group block">
            <Card
              padding="md"
              className="flex h-full flex-col justify-between gap-4 hover:border-accent-border hover:bg-surface-subtle"
            >
              <div className="space-y-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-[#c4b5fd]">
                  <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <h3 className="text-sm font-semibold text-ink">
                  Generate Tailored Questions
                </h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Create category- and difficulty-tuned prompts with follow-ups
                  using GLM-5.3 Flash.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#c4b5fd] transition-transform group-hover:translate-x-0.5">
                Generate now <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Card>
          </Link>

          <Link to="/resume" className="group block">
            <Card
              padding="md"
              className="flex h-full flex-col justify-between gap-4 hover:border-cyan-border hover:bg-surface-subtle"
            >
              <div className="space-y-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-border bg-cyan-soft text-cyan">
                  <FileUser className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <h3 className="text-sm font-semibold text-ink">
                  Upload Resume & Match Skills
                </h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  Extract PDF details with Document AI and compare skills with
                  EmbeddingGemma 2.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-cyan transition-transform group-hover:translate-x-0.5">
                Open resume <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Card>
          </Link>
        </div>
      </section>

      {/* Recent Interview Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            Recent interview activity
          </h2>
          {metrics.totalSessions > 0 && (
            <Link
              to="/progress"
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-ink"
            >
              View all <TrendingUp className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {isHydratingHistory && metrics.recent.length === 0 ? (
          <Card
            padding="lg"
            className="flex items-center justify-center gap-2.5 py-12 text-sm text-ink-secondary"
          >
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            <span>Loading your recent sessions…</span>
          </Card>
        ) : metrics.recent.length === 0 ? (
          <Card padding="lg" className="text-center">
            <div className="mx-auto flex max-w-md flex-col items-center py-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-accent-border bg-accent-soft text-accent">
                <Mic className="h-6 w-6" strokeWidth={1.75} />
              </div>
              <h3 className="mt-4 text-base font-semibold text-ink">
                Start your first interview session
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                Your recorded answers, transcripts, context-aware feedback, and
                progress trends will appear here once you complete your first
                attempt.
              </p>
              <Link to="/record" className="mt-5">
                <Button variant="primary" size="md">
                  <Mic className="h-4 w-4" />
                  Record First Answer
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <Card padding="none" className="divide-y divide-border overflow-hidden">
            {metrics.recent.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-surface-subtle/60 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate text-sm font-medium text-ink">
                    {item.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <StatusBadge tone="neutral">{item.category}</StatusBadge>
                    <span>{formatShortDate(item.date)}</span>
                    {item.durationSeconds ? (
                      <>
                        <span aria-hidden="true">•</span>
                        <span className="tabular-nums">
                          {formatDuration(item.durationSeconds)}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {typeof item.estimatedScore === 'number' ? (
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {item.estimatedScore}
                      <span className="text-xs font-normal text-ink-muted">
                        /100
                      </span>
                    </span>
                  ) : (
                    <StatusBadge tone="neutral">Pending</StatusBadge>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenReport(item)}
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
