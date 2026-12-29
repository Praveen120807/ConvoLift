import { Activity, Info } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';

export function PracticeVsPerformanceSection({ practiceVsPerformance }) {
  if (!practiceVsPerformance) return null;

  const {
    totalCompletedPractice = 0,
    totalCompletedAssessments = 0,
    practiceFrequency = { last7Days: 0, last30Days: 0, perWeek: 0 },
    testScoreProgression = [],
    practiceScoreProgression = [],
    skillComparisons = [],
    categoryAlignment = [],
    observedPatterns = [],
  } = practiceVsPerformance;

  const kpis = [
    {
      label: 'Practice Sessions',
      value: totalCompletedPractice,
      sub: 'Completed in Record',
    },
    {
      label: 'Formal Assessments',
      value: totalCompletedAssessments,
      sub: 'Completed in Test',
    },
    {
      label: 'Recent Practice',
      value: `${practiceFrequency.last7Days} (7d)`,
      sub: `${practiceFrequency.last30Days} in last 30 days`,
    },
    {
      label: 'Practice Cadence',
      value: `${practiceFrequency.perWeek}/wk`,
      sub: 'Average Record frequency',
    },
  ];

  // Dual-series SVG chart (strictly separate Record vs Test series)
  const W = 640;
  const H = 200;
  const PAD_X = 40;
  const PAD_Y = 24;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const mapSeries = (items) =>
    items.map((item, idx) => {
      const x =
        items.length === 1
          ? PAD_X + plotW / 2
          : PAD_X + (idx / (items.length - 1)) * plotW;
      const clamped = Math.max(0, Math.min(100, item.score ?? 0));
      const y = PAD_Y + plotH - (clamped / 100) * plotH;
      return { ...item, x, y };
    });

  const testPts = mapSeries(testScoreProgression);
  const practicePts = mapSeries(practiceScoreProgression);
  const testPolyline = testPts.map((p) => `${p.x},${p.y}`).join(' ');
  const practicePolyline = practicePts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <section className="space-y-5">
      <div>
        <p className="text-[11px] font-semibold tracking-wider text-cyan uppercase">
          Record Practice vs Test Outcomes
        </p>
        <h3 className="mt-1 text-base font-semibold tracking-tight text-ink">
          Practice vs Performance
        </h3>
        <p className="mt-0.5 text-xs text-ink-secondary">
          Compare your Record practice cadence and scores alongside formal Test assessment outcomes.
        </p>
      </div>

      {/* Non-causal & separate-scales notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-ink-secondary">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-muted" />
        <p className="leading-relaxed">
          Record practice scores and Test assessment scores are tracked on separate scales and are never merged. Observed patterns show activity coinciding with outcomes, not guaranteed causation.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} padding="md" className="space-y-1">
            <p className="text-[11px] font-medium text-ink-muted">{k.label}</p>
            <p className="text-xl font-semibold tracking-tight text-ink">
              {k.value}
            </p>
            <p className="text-[11px] text-ink-secondary">{k.sub}</p>
          </Card>
        ))}
      </div>

      {/* Dual Progression Chart */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-accent" />
            <span className="text-xs font-semibold text-ink">
              Separate Score Progressions
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan" />
              Test Assessments ({testPts.length})
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink-secondary">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              Record Practice ({practicePts.length})
            </span>
          </div>
        </div>

        {testPts.length === 0 && practicePts.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">
            Complete a Record practice session or a Test assessment to view score progressions.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-48 w-full min-w-[320px]"
              role="img"
              aria-label="Separate Record practice and Test assessment score progressions"
            >
              {[0, 25, 50, 75, 100].map((tick) => {
                const y = PAD_Y + plotH - (tick / 100) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD_X}
                      x2={W - PAD_X}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      className="text-border"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={PAD_X - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-ink-muted text-[10px]"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {practicePts.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#8b5cf6"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  points={practicePolyline}
                />
              )}
              {practicePts.map((p) => (
                <circle
                  key={`rec-${p.id}`}
                  cx={p.x}
                  cy={p.y}
                  r="4"
                  fill="#8b5cf6"
                >
                  <title>{`Record (${p.category}): ${p.score}/100 on ${formatShortDate(p.date)}`}</title>
                </circle>
              ))}

              {testPts.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="2.5"
                  points={testPolyline}
                />
              )}
              {testPts.map((p) => (
                <circle
                  key={`test-${p.id}`}
                  cx={p.x}
                  cy={p.y}
                  r="4.5"
                  fill="#06b6d4"
                >
                  <title>{`Test (${p.languageName} • ${p.category}): ${p.score}/100 on ${formatShortDate(p.date)}`}</title>
                </circle>
              ))}
            </svg>
          </div>
        )}
      </Card>

      {/* Skill-wise Practice vs Assessment Comparisons */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding="md" className="space-y-3">
          <h4 className="text-xs font-semibold text-ink">
            Skill-wise Comparison (Separate Averages)
          </h4>
          <div className="space-y-3">
            {skillComparisons.map((skill) => (
              <div key={skill.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">{skill.label}</span>
                  <span className="text-[11px] text-ink-secondary">
                    Practice:{' '}
                    <strong className="text-ink">
                      {skill.practiceAvg !== null ? `${skill.practiceAvg}/100` : '—'}
                    </strong>{' '}
                    • Test:{' '}
                    <strong className="text-ink">
                      {skill.assessmentAvg !== null ? `${skill.assessmentAvg}/100` : '—'}
                    </strong>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${skill.practiceAvg ?? 0}%` }}
                    />
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-cyan"
                      style={{ width: `${skill.assessmentAvg ?? 0}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Observed Patterns & Category Alignment */}
        <Card padding="md" className="space-y-3">
          <h4 className="text-xs font-semibold text-ink">
            Observed Practice &amp; Category Patterns
          </h4>

          {observedPatterns.length > 0 && (
            <ul className="space-y-2">
              {observedPatterns.map((pat, idx) => (
                <li
                  key={idx}
                  className="rounded-lg border border-border bg-surface-muted/60 p-2.5 text-xs leading-relaxed text-ink-secondary"
                >
                  {pat}
                </li>
              ))}
            </ul>
          )}

          {categoryAlignment.length > 0 && (
            <div className="space-y-2 pt-1">
              {categoryAlignment.map((cat) => (
                <div
                  key={cat.recordCategory}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
                >
                  <span className="font-medium text-ink">{cat.label}</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge tone="neutral">
                      {cat.practiceCount} Practice
                    </StatusBadge>
                    <StatusBadge tone="accent">
                      {cat.assessmentCount} Test
                      {cat.latestAssessmentScore !== null
                        ? ` (${cat.latestAssessmentScore}/100)`
                        : ''}
                    </StatusBadge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </section>
  );
}
