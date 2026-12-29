import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Gauge,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { evaluateWithPrism, fetchPrismDecision } from '../../utils/prismApi';

const pct = (value) =>
  typeof value === 'number' && Number.isFinite(value)
    ? `${Math.round(value * 100)}%`
    : '—';

const RELEVANCE_LABEL = {
  RELEVANT: { label: 'Relevant', tone: 'success' },
  PARTIALLY_RELEVANT: { label: 'Partially Relevant', tone: 'accent' },
  IRRELEVANT: { label: 'Irrelevant', tone: 'warning' },
  INSUFFICIENT_INFORMATION: { label: 'Insufficient Info', tone: 'warning' },
};

const SPECIFICITY_LABEL = {
  none: 'None',
  vague: 'Vague',
  moderate: 'Moderate',
  specific: 'Specific',
  highly_specific: 'Highly Specific',
};

function SignalRow({ label, description, noul }) {
  const yesPct =
    typeof noul?.yesProbability === 'number'
      ? Math.round(noul.yesProbability * 100)
      : null;

  return (
    <div className="min-w-0 space-y-1.5 rounded-lg border border-border bg-canvas p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">{label}</span>
        <StatusBadge tone={noul?.value ? 'success' : 'neutral'}>
          {noul?.value === true ? 'Yes' : noul?.value === false ? 'No' : '—'}
          {yesPct !== null ? ` · ${yesPct}%` : ''}
        </StatusBadge>
      </div>
      <p className="text-[11px] leading-relaxed text-ink-muted">{description}</p>
      {yesPct !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${Math.max(2, yesPct)}%` }}
          />
        </div>
      )}
    </div>
  );
}

export function AnswerIntelligenceSection({
  sessionId = null,
  category = 'Introduction',
  question = '',
  transcript = '',
}) {
  const [decision, setDecision] = useState(null);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    setIsLoadingSaved(true);
    fetchPrismDecision(sessionId)
      .then((saved) => {
        if (active && saved) setDecision(saved);
      })
      .catch(() => {
        // Non-blocking optional signal
      })
      .finally(() => {
        if (active) setIsLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  const handleEvaluate = async () => {
    if (!transcript?.trim() || !question?.trim() || isEvaluating) return;
    setIsEvaluating(true);
    setError(null);
    try {
      const result = await evaluateWithPrism({
        sessionId,
        category,
        question,
        transcript,
      });
      setDecision(result);
    } catch (err) {
      setError(
        err?.message || 'Could not run Sarvam Prism Answer Intelligence.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const relMeta = decision?.relevanceChoice
    ? RELEVANCE_LABEL[decision.relevanceChoice] || {
        label: decision.relevanceChoice,
        tone: 'neutral',
      }
    : null;

  const specPercent =
    typeof decision?.specificityScore === 'number'
      ? Math.max(2, Math.min(100, Math.round((decision.specificityScore / 4) * 100)))
      : null;

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Gauge className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-ink">
              Answer Intelligence (Sarvam Prism)
            </h3>
            <StatusBadge tone="neutral">Probabilistic Signal</StatusBadge>
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            Structured probabilities from <span className="font-medium text-ink-secondary">sarvam-prism</span>{' '}
            (<code className="text-[11px]">POST /v2/systemone</code>) — separate
            from the Sarvam 105B linguistic evaluation below.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleEvaluate}
          disabled={isEvaluating || isLoadingSaved || !transcript?.trim()}
          className="shrink-0 self-start sm:self-center"
        >
          {isEvaluating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Evaluating…
            </>
          ) : decision ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              Re-run
            </>
          ) : (
            <>
              <Gauge className="h-3.5 w-3.5" strokeWidth={1.75} />
              Run Answer Intelligence
            </>
          )}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink"
        >
          <AlertCircle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
            strokeWidth={2}
          />
          <span className="min-w-0 leading-relaxed wrap-anywhere">{error}</span>
        </div>
      )}

      {decision && (
        <div className="space-y-4">
          {decision.isLowConfidence && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft/60 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning"
                strokeWidth={2}
              />
              <span className="min-w-0 wrap-anywhere">
                <strong>Low confidence signal:</strong> Prism probabilities are
                uncertain for this answer. Rely on the full Sarvam 105B
                evaluation below rather than this decision signal alone.
              </span>
            </div>
          )}

          {/* Relevance & Specificity row */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="min-w-0 space-y-2.5 rounded-lg border border-border bg-canvas p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                  Relevance Assessment
                </p>
                <StatusBadge tone={relMeta?.tone || 'neutral'}>
                  {relMeta?.label}
                </StatusBadge>
              </div>
              <p className="text-xs text-ink-secondary tabular-nums">
                Confidence: <strong>{pct(decision.relevanceConfidence)}</strong>
              </p>
              <div className="space-y-1.5 pt-1">
                {Object.entries(decision.relevanceProbabilities || {}).map(
                  ([key, prob]) => {
                    const width = Math.max(1, Math.round(Number(prob) * 100));
                    return (
                      <div key={key} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                          <span className="truncate">{key}</span>
                          <span className="tabular-nums">{pct(prob)}</span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-ink/40"
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>

            <div className="min-w-0 space-y-2.5 rounded-lg border border-border bg-canvas p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                  Specificity Assessment
                </p>
                <StatusBadge tone="accent">
                  {SPECIFICITY_LABEL[decision.specificityLevel] ||
                    decision.specificityLevel ||
                    '—'}
                </StatusBadge>
              </div>
              <p className="text-xs text-ink-secondary tabular-nums">
                Expected score:{' '}
                <strong>
                  {typeof decision.specificityScore === 'number'
                    ? `${decision.specificityScore.toFixed(2)} / 4.00`
                    : '—'}
                </strong>
              </p>
              {specPercent !== null && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${specPercent}%` }}
                  />
                </div>
              )}
              <p className="text-[11px] leading-relaxed text-ink-muted">
                Measures concrete detail relevant to the question. Concise,
                direct answers can still score high.
              </p>
            </div>
          </div>

          {/* Evidence & Examples noul signals */}
          <div className="grid gap-3 md:grid-cols-3">
            <SignalRow
              label="Addresses Question"
              description="Probability the answer responds directly to the prompt."
              noul={decision.addressesQuestion}
            />
            <SignalRow
              label="Contains Evidence"
              description="Includes skills, coursework, projects, actions, or reasoning."
              noul={decision.containsEvidence}
            />
            <SignalRow
              label="Practical Examples"
              description="Includes at least one concrete example illustrating a point."
              noul={decision.containsExamples}
            />
          </div>

          {/* Fairness notice */}
          <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas/70 px-3 py-2 text-[11px] text-ink-muted">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              Fairness guardrail: Prism signals do not penalize short answers,
              simple English, or grammar mistakes, and are never used alone to
              reject a response.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
