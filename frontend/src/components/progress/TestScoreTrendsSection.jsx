import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';

export function TestScoreTrendsSection({ overview, scoreTrends = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const metrics = [
    { label: 'Completed Tests', value: overview?.totalCompleted ?? 0, sub: 'Timed AI assessments' },
    {
      label: 'Latest Score',
      value: overview?.latestScore !== null && overview?.latestScore !== undefined ? `${overview.latestScore}/100` : '—',
      sub:
        typeof overview?.scoreDelta === 'number'
          ? `${overview.scoreDelta >= 0 ? '+' : ''}${overview.scoreDelta} vs previous`
          : 'Most recent test',
    },
    {
      label: 'Previous Score',
      value: overview?.previousScore !== null && overview?.previousScore !== undefined ? `${overview.previousScore}/100` : '—',
      sub: 'Prior completed test',
    },
    {
      label: 'Best Score',
      value: overview?.bestScore !== null && overview?.bestScore !== undefined ? `${overview.bestScore}/100` : '—',
      sub: 'Personal highest',
    },
    {
      label: 'Average Score',
      value: overview?.averageScore !== null && overview?.averageScore !== undefined ? `${overview.averageScore}/100` : '—',
      sub: 'Across completed tests',
    },
  ];

  // SVG chart coordinates (640 x 210 viewBox)
  const W = 640;
  const H = 210;
  const PAD_X = 40;
  const PAD_Y = 26;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const points = scoreTrends.map((item, idx) => {
    const x =
      scoreTrends.length === 1
        ? PAD_X + plotW / 2
        : PAD_X + (idx / (scoreTrends.length - 1)) * plotW;
    const y = PAD_Y + ((100 - Math.max(0, Math.min(100, item.overallScore))) / 100) * plotH;
    return { ...item, x, y, idx };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const activePoint =
    hoveredIdx !== null && points[hoveredIdx]
      ? points[hoveredIdx]
      : points[points.length - 1] || null;

  return (
    <section className="space-y-5">
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <Card key={m.label} padding="md" interactive>
            <p className="text-xs font-medium text-ink-muted">{m.label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">
              {m.value}
            </p>
            <p className="mt-1 text-xs text-ink-secondary">{m.sub}</p>
          </Card>
        ))}
      </div>

      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-cyan" strokeWidth={1.75} />
            <h3 className="text-base font-semibold text-ink">
              Test Score Progression
            </h3>
          </div>
          {activePoint && (
            <StatusBadge tone="cyan">
              {formatShortDate(activePoint.date)} · {activePoint.languageName} · {activePoint.overallScore}/100
            </StatusBadge>
          )}
        </div>

        {points.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-canvas px-4 py-10 text-center text-xs text-ink-muted">
            Complete a timed interview in ConvoLift Test to see your real score progression over time.
          </div>
        ) : (
          <div className="space-y-2">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-52 w-full overflow-visible"
              role="img"
              aria-label="Test assessment score trend chart"
            >
              {[0, 25, 50, 75, 100].map((tick) => {
                const y = PAD_Y + ((100 - tick) / 100) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD_X}
                      x2={W - PAD_X}
                      y1={y}
                      y2={y}
                      stroke="#273449"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                    <text
                      x={PAD_X - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#7c8da6"
                      fontSize="10"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="url(#convoliftTrendGrad)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polyline}
                />
              )}

              <defs>
                <linearGradient id="convoliftTrendGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#22d3ee" />
                </linearGradient>
              </defs>

              {points.map((p) => {
                const isActive = hoveredIdx === p.idx;
                return (
                  <g
                    key={p.id}
                    onMouseEnter={() => setHoveredIdx(p.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isActive ? 7 : 5}
                      fill={isActive ? '#22d3ee' : '#8b5cf6'}
                      stroke="#0b1020"
                      strokeWidth="2"
                    />
                    <text
                      x={p.x}
                      y={H - 4}
                      textAnchor="middle"
                      fill="#7c8da6"
                      fontSize="10"
                    >
                      {formatShortDate(p.date)}
                    </text>
                  </g>
                );
              })}
            </svg>
            {points.length === 1 && (
              <p className="text-center text-xs text-ink-muted">
                1 completed assessment recorded. Complete another Test assessment to plot trend changes.
              </p>
            )}
          </div>
        )}
      </Card>
    </section>
  );
}
