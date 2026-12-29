import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { formatDuration, formatShortDate } from '../../utils/formatters';

const SKILL_META = [
  { key: 'fluency', label: 'Fluency' },
  { key: 'grammar', label: 'Grammar' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'pronunciation', label: 'Pronunciation' },
  { key: 'clarity', label: 'Communication Clarity' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'structure', label: 'Response Structure' },
  { key: 'listening', label: 'Listening & Comprehension' },
  { key: 'followUp', label: 'Follow-up Handling' },
];

export function TestReportView({ assessment, onStartNew }) {
  if (!assessment) return null;

  const skills = assessment.skillScores || {};
  const turns = Array.isArray(assessment.turns) ? assessment.turns : [];
  const strongest = Array.isArray(assessment.strongestResponses)
    ? assessment.strongestResponses
    : [];
  const weakest = Array.isArray(assessment.weakestResponses)
    ? assessment.weakestResponses
    : [];
  const grammarMistakes = Array.isArray(assessment.grammarMistakes)
    ? assessment.grammarMistakes
    : [];
  const vocabSuggestions = Array.isArray(assessment.vocabularySuggestions)
    ? assessment.vocabularySuggestions
    : [];
  const pronunciationObs = Array.isArray(assessment.pronunciationObservations)
    ? assessment.pronunciationObservations
    : [];
  const weaknesses = Array.isArray(assessment.communicationWeaknesses)
    ? assessment.communicationWeaknesses
    : [];
  const structureImps = Array.isArray(assessment.structureImprovements)
    ? assessment.structureImprovements
    : [];
  const recommendations = Array.isArray(assessment.recommendations)
    ? assessment.recommendations
    : [];

  return (
    <div className="space-y-8">
      {/* Overall Result Banner */}
      <Card padding="lg" className="space-y-5">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="success" dot>
                {assessment.status}
              </StatusBadge>
              <StatusBadge tone="accent">{assessment.category}</StatusBadge>
              <StatusBadge tone="cyan">{assessment.interviewType}</StatusBadge>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              Assessment Evaluation Complete
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {assessment.summaryMessage ||
                'Comprehensive post-interview evaluation across all recorded turns.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-ink-muted">
              <span>Assessed Level: <strong className="text-ink">{assessment.assessedProficiency || assessment.proficiency}</strong></span>
              <span>Personality: <strong className="text-ink">{assessment.personality}</strong></span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {formatDuration(assessment.elapsedSeconds || 0)} / {assessment.durationMinutes} min
              </span>
              <span>{formatShortDate(assessment.createdAt)}</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-start rounded-xl border border-accent-border/40 bg-accent-soft/50 px-6 py-4 md:items-end">
            <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
              Overall Score
            </span>
            <div className="mt-1 flex items-baseline gap-1 tabular-nums">
              <span className="text-4xl font-semibold tracking-tight text-ink">
                {assessment.overallScore ?? '—'}
              </span>
              <span className="text-sm text-ink-muted">/100</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-ink-muted">
            Based strictly on your recorded transcripts and audio timing metrics. Confidence or emotion is never inferred as objective fact.
          </p>
          {onStartNew && (
            <Button variant="primary" size="sm" onClick={onStartNew}>
              Take Another Test
            </Button>
          )}
        </div>
      </Card>

      {/* 9-Dimension Skill Breakdown */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-cyan" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">
            9-Dimension Skill Breakdown
          </h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SKILL_META.map(({ key, label }) => {
            const item = skills[key] || {};
            const score = typeof item.score === 'number' ? item.score : 0;
            return (
              <Card key={key} padding="md" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-ink">{label}</span>
                  <span className="text-sm font-semibold text-ink tabular-nums">
                    {score}/100
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="bg-brand-gradient h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {item.explanation || 'Evaluated from conversation turns.'}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Strongest & Weakest Responses */}
      {(strongest.length > 0 || weakest.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-success">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              <h3 className="text-sm font-semibold">Strongest Responses</h3>
            </div>
            {strongest.length > 0 ? (
              <ul className="space-y-3">
                {strongest.map((r, i) => (
                  <li key={i} className="rounded-lg border border-border bg-canvas p-3 text-xs space-y-1">
                    {r.quote && <p className="font-medium text-ink">“{r.quote}”</p>}
                    <p className="text-ink-secondary">{r.reason}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">No standout responses highlighted.</p>
            )}
          </Card>

          <Card padding="md" className="space-y-3">
            <div className="flex items-center gap-2 text-warning">
              <AlertCircle className="h-4 w-4" strokeWidth={1.75} />
              <h3 className="text-sm font-semibold">Weakest Responses</h3>
            </div>
            {weakest.length > 0 ? (
              <ul className="space-y-3">
                {weakest.map((r, i) => (
                  <li key={i} className="rounded-lg border border-border bg-canvas p-3 text-xs space-y-1">
                    {r.quote && <p className="font-medium text-ink">“{r.quote}”</p>}
                    <p className="text-ink-secondary">{r.reason}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">No major weak responses flagged.</p>
            )}
          </Card>
        </div>
      )}

      {/* Grammar & Vocabulary */}
      {(grammarMistakes.length > 0 || vocabSuggestions.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padding="md" className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">Grammar Corrections</h3>
            {grammarMistakes.length > 0 ? (
              <ul className="space-y-2.5">
                {grammarMistakes.map((g, i) => (
                  <li key={i} className="rounded-lg border border-border bg-canvas p-3 text-xs space-y-1">
                    <p className="text-ink-muted line-through wrap-anywhere">{g.original}</p>
                    <p className="font-medium text-success wrap-anywhere">{g.corrected}</p>
                    <p className="text-ink-secondary">{g.explanation}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">No grammar corrections needed.</p>
            )}
          </Card>

          <Card padding="md" className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">Vocabulary Upgrades</h3>
            {vocabSuggestions.length > 0 ? (
              <ul className="space-y-2.5">
                {vocabSuggestions.map((v, i) => (
                  <li key={i} className="rounded-lg border border-border bg-canvas p-3 text-xs space-y-1">
                    <p className="text-ink">
                      <span className="text-ink-muted">{v.original}</span> →{' '}
                      <span className="font-medium text-cyan">{v.suggestion}</span>
                    </p>
                    <p className="text-ink-secondary">{v.reason}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-muted">Vocabulary was appropriate across turns.</p>
            )}
          </Card>
        </div>
      )}

      {/* Pronunciation, Weaknesses & Structure */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card padding="md" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">Pronunciation Observations</h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-ink-secondary">
            {(pronunciationObs.length > 0
              ? pronunciationObs
              : ['Observed via speech-recognition word intelligibility.']).map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </Card>
        <Card padding="md" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">Communication Weaknesses</h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-ink-secondary">
            {(weaknesses.length > 0
              ? weaknesses
              : ['No critical communication blockers identified.']).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Card>
        <Card padding="md" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-ink">Structure Improvements</h3>
          <ul className="list-disc space-y-1.5 pl-4 text-xs text-ink-secondary">
            {(structureImps.length > 0
              ? structureImps
              : ['Continue framing answers with clear context, action, and outcome.']).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Actionable Improvement Plan */}
      <Card padding="lg" className="space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-accent" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">Actionable Improvement Plan</h3>
        </div>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-ink-secondary">
          {(recommendations.length > 0
            ? recommendations
            : ['Review your full transcript below and practice concise, structured responses.']).map((rec, i) => (
            <li key={i}>{rec}</li>
          ))}
        </ol>
      </Card>

      {/* Full Interview Transcript */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-cyan" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-ink">
            Complete Interview Transcript ({turns.length} {turns.length === 1 ? 'turn' : 'turns'})
          </h3>
        </div>
        <div className="space-y-3">
          {turns.map((turn) => (
            <Card key={turn.id || turn.turnIndex} padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge tone="accent">Turn {turn.turnIndex}</StatusBadge>
                {turn.speechMetrics && (
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    Active speech: {turn.speechMetrics.activeSpeechSeconds ?? 0}s · Pauses: {turn.speechMetrics.pauseCount ?? 0}
                    {turn.speechMetrics.wpm ? ` · ${turn.speechMetrics.wpm} WPM` : ''}
                  </span>
                )}
              </div>
              <div className="rounded-lg border border-border bg-canvas p-3.5">
                <p className="text-[11px] font-semibold tracking-wider text-cyan uppercase">
                  AI Interviewer
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink">
                  {turn.interviewerQuestion}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-surface-subtle/50 p-3.5">
                <p className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                  Your Answer ({turn.detectedLanguage || assessment.language})
                </p>
                <p dir="auto" className="mt-1 text-sm leading-relaxed text-ink-secondary">
                  {turn.candidateTranscript || 'No spoken words detected.'}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {assessment.closingStatement && (
        <Card padding="md" className="flex items-start gap-2.5 text-xs text-ink-secondary">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
          <p>
            <strong className="text-ink">Closing Statement:</strong> {assessment.closingStatement}
          </p>
        </Card>
      )}
    </div>
  );
}
