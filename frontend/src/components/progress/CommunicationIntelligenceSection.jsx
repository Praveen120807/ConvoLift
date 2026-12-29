import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { formatShortDate } from '../../utils/formatters';

const INSIGHT_TONE = {
  improvement: 'success',
  decline: 'warning',
  inconsistency: 'warning',
  category_gap: 'accent',
  stability: 'neutral',
  normal_variation: 'neutral',
  insufficient_data: 'neutral',
};

const INSIGHT_LABEL = {
  improvement: 'Trend',
  decline: 'Watch',
  inconsistency: 'Inconsistent',
  category_gap: 'Category Gap',
  stability: 'Stable',
  normal_variation: 'Normal Variation',
  insufficient_data: 'Baseline',
};

export function CommunicationIntelligenceSection({
  intelligence,
  selectedLanguage,
  onLanguageChange,
}) {
  const navigate = useNavigate();
  const [expandedEvidence, setExpandedEvidence] = useState({});

  if (!intelligence) return null;

  const {
    availableLanguages = [],
    insights = [],
    aiSummary,
    aiStatus,
    strengthWeakness,
    nextAction,
    activeLanguageName,
  } = intelligence;

  const strengths = strengthWeakness?.strengths || [];
  const weaknesses = strengthWeakness?.weaknesses || [];

  const toggleEvidence = (id) => {
    setExpandedEvidence((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-accent uppercase">
            AI Communication Intelligence
          </p>
          <h3 className="mt-1 text-base font-semibold tracking-tight text-ink">
            Your Communication Insights
          </h3>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Evidence-based trends, 9-dimension strengths &amp; weaknesses, and targeted next actions. Scores are never compared across languages.
          </p>
        </div>

        {availableLanguages.length > 0 && (
          <div className="flex items-center gap-2">
            <Globe className="h-3.5 w-3.5 text-ink-muted" />
            <select
              aria-label="Filter communication intelligence by language"
              value={selectedLanguage}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
            >
              <option value="all">All Languages (Per-language insights)</option>
              {availableLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.count})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Personalized Next Action */}
      {nextAction && (
        <Card
          padding="md"
          className="border-accent-border/40 bg-accent-soft/40"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Compass className="h-4 w-4 text-accent" />
                <span className="text-[11px] font-semibold tracking-wider text-accent uppercase">
                  Personalized Next Action
                </span>
                <StatusBadge tone="neutral">{nextAction.languageName}</StatusBadge>
                {nextAction.suggestedCategory && (
                  <StatusBadge tone="accent">
                    {nextAction.suggestedCategory}
                  </StatusBadge>
                )}
              </div>
              <p className="text-sm font-semibold text-ink">
                {nextAction.title}
              </p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                {nextAction.suggestedActivity}
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              className="shrink-0"
              onClick={() => navigate(nextAction.route || '/record')}
            >
              {nextAction.ctaLabel || 'Start Practice'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </Card>
      )}

      {/* Optional Sarvam 105B Natural-Language Summary */}
      {aiSummary && (
        <Card padding="md" className="border-cyan/25 bg-surface">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold tracking-wider text-cyan uppercase">
                  Sarvam 105B Coaching Summary
                </span>
                <StatusBadge tone="neutral">
                  {aiStatus === 'cached' ? 'Cached' : 'Live AI'}
                </StatusBadge>
              </div>
              <p className="text-xs leading-relaxed text-ink">{aiSummary}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Communication Insights List */}
      {insights.length === 0 ? (
        <Card padding="md" className="text-xs text-ink-secondary">
          Complete at least one Test assessment to unlock personalized communication insights.
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((item) => {
            const isExpanded = Boolean(expandedEvidence[item.id]);
            const hasEvidence =
              Array.isArray(item.evidence) && item.evidence.length > 0;
            return (
              <Card key={item.id} padding="md" className="flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge tone={INSIGHT_TONE[item.type] || 'neutral'}>
                      {INSIGHT_LABEL[item.type] || 'Insight'}
                    </StatusBadge>
                    <span className="text-[11px] font-medium text-ink-muted">
                      {item.languageName}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-ink">{item.title}</p>
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    {item.description}
                  </p>
                </div>

                {hasEvidence && (
                  <div className="border-t border-border pt-2">
                    <button
                      type="button"
                      onClick={() => toggleEvidence(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          Hide evidence ({item.evidence.length})
                          <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          View evidence ({item.evidence.length} assessments)
                          <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>

                    {isExpanded && (
                      <ul className="mt-2 space-y-1.5">
                        {item.evidence.map((ev, idx) => (
                          <li
                            key={`${item.id}-ev-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="text-ink-secondary">
                              {formatShortDate(ev.date)} • {ev.category} ({ev.languageName})
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-ink">
                                {ev.score}/100
                              </span>
                              {ev.assessmentId && (
                                <button
                                  type="button"
                                  onClick={() => navigate(`/test/${ev.assessmentId}`)}
                                  className="text-accent hover:underline"
                                >
                                  Report
                                </button>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Strength and Weakness Detection */}
      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
              9-Dimension Strengths &amp; Focus Areas ({activeLanguageName})
            </h4>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Strengths */}
            <Card padding="md" className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                <span className="text-xs font-semibold text-ink">
                  Top Strengths
                </span>
              </div>
              {strengths.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  No scored dimensions available yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {strengths.map((s) => (
                    <div
                      key={s.key}
                      className="rounded-lg border border-border bg-surface-muted/60 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {s.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge tone="success">
                            Avg {s.averageScore}/100
                          </StatusBadge>
                          {typeof s.delta === 'number' && (
                            <span className="text-[11px] text-ink-muted">
                              ({s.delta >= 0 ? '+' : ''}
                              {s.delta} recent)
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        {s.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Weaknesses */}
            <Card padding="md" className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span className="text-xs font-semibold text-ink">
                  Priority Weaknesses &amp; Practice Targets
                </span>
              </div>
              {weaknesses.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  Complete more assessments with multiple scored dimensions to identify priority gaps.
                </p>
              ) : (
                <div className="space-y-3">
                  {weaknesses.map((w) => (
                    <div
                      key={w.key}
                      className="rounded-lg border border-warning/25 bg-warning-soft/30 p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">
                          {w.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge tone="warning">
                            Avg {w.averageScore}/100
                          </StatusBadge>
                          <StatusBadge tone="accent">
                            Record: {w.suggestedRecordCategory}
                          </StatusBadge>
                        </div>
                      </div>
                      <p className="text-[11px] text-ink-secondary">
                        <strong className="text-ink">Why:</strong> {w.whyIdentified}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        <strong className="text-ink">Practice:</strong>{' '}
                        {w.recommendedActivity}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
                        <Target className="h-3 w-3 shrink-0" />
                        <span>{w.measurableTarget}</span>
                      </div>
                      {Array.isArray(w.evidence) && w.evidence.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {w.evidence.map((ev, i) => (
                            <button
                              key={`${w.key}-ev-${i}`}
                              type="button"
                              onClick={() =>
                                ev.assessmentId &&
                                navigate(`/test/${ev.assessmentId}`)
                              }
                              className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[10px] text-ink-secondary hover:border-accent hover:text-ink"
                            >
                              <TrendingUp className="h-2.5 w-2.5 text-ink-muted" />
                              {formatShortDate(ev.date)}: {ev.score}/100
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </section>
  );
}
