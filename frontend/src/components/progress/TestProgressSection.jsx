import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, ClipboardCheck, Loader2 } from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { listTestAssessments } from '../../utils/testApi';
import { formatDuration, formatShortDate } from '../../utils/formatters';

export function TestProgressSection() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listTestAssessments()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        // Non-blocking
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const summary = data?.summary || {
    totalCompleted: 0,
    latestScore: null,
    bestScore: null,
    skillAverages: {},
  };
  const assessments = Array.isArray(data?.assessments) ? data.assessments : [];
  const skillEntries = Object.entries(summary.skillAverages || {});

  return (
    <section className="space-y-6 border-t border-border pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-cyan uppercase">
            Formal Assessments (Separate from Practice)
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
            ConvoLift Test History & Trends
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Timed AI-led interview assessments are tracked separately from Record practice scores.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => navigate('/test')}>
          <ClipboardCheck className="h-3.5 w-3.5" />
          New Test Assessment
        </Button>
      </div>

      {loading ? (
        <Card padding="md" className="flex items-center gap-2 text-xs text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span>Loading Test assessment history…</span>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card padding="md">
              <p className="text-xs font-medium text-ink-muted">Completed Tests</p>
              <p className="mt-2 text-3xl font-semibold text-ink tabular-nums">
                {summary.totalCompleted}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">Timed AI assessments</p>
            </Card>
            <Card padding="md">
              <p className="text-xs font-medium text-ink-muted">Latest Test Score</p>
              <p className="mt-2 text-3xl font-semibold text-ink tabular-nums">
                {summary.latestScore !== null ? `${summary.latestScore}/100` : '—'}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">Most recent completed test</p>
            </Card>
            <Card padding="md">
              <p className="text-xs font-medium text-ink-muted">Best Test Score</p>
              <p className="mt-2 text-3xl font-semibold text-ink tabular-nums">
                {summary.bestScore !== null ? `${summary.bestScore}/100` : '—'}
              </p>
              <p className="mt-1 text-xs text-ink-secondary">Highest assessment score</p>
            </Card>
          </div>

          {skillEntries.length > 0 && (
            <Card padding="md" className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">
                Skill-wise Assessment Averages
              </h3>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {skillEntries.map(([skill, avg]) => (
                  <div key={skill} className="rounded-lg border border-border bg-canvas px-3 py-2.5">
                    <p className="text-[11px] font-medium capitalize text-ink-muted">
                      {skill}
                    </p>
                    <p className="mt-1 text-base font-semibold text-ink tabular-nums">
                      {avg}/100
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {assessments.length === 0 ? (
            <Card padding="md" className="text-xs text-ink-secondary">
              No Test assessments taken yet. Start a live timed interview from the Test workspace.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {assessments.map((a) => (
                <Card
                  key={a.id}
                  padding="md"
                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {a.category} · {a.interviewType}
                      </span>
                      <StatusBadge tone={a.status === 'COMPLETED' ? 'success' : 'accent'}>
                        {a.status}
                      </StatusBadge>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {a.language} · {a.proficiency} · {a.personality} · {formatDuration(a.elapsedSeconds || 0)} · {formatShortDate(a.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {typeof a.overallScore === 'number' && (
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        {a.overallScore}/100
                      </span>
                    )}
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
        </>
      )}
    </section>
  );
}
