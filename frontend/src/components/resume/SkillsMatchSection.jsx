import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  GitCompareArrows,
  Info,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { fetchSkillMatch, runSkillMatch } from '../../utils/embeddingApi';

export function SkillsMatchSection({
  resumeId,
  jobDescription = '',
  personalizedQuestions = {},
}) {
  const [match, setMatch] = useState(null);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!resumeId) return;
    let active = true;
    setIsLoadingSaved(true);
    fetchSkillMatch(resumeId)
      .then((saved) => {
        if (active && saved) setMatch(saved);
      })
      .catch(() => {
        // Non-blocking optional feature
      })
      .finally(() => {
        if (active) setIsLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, [resumeId]);

  const handleMatch = async () => {
    if (!resumeId || isMatching) return;
    const trimmedJd = String(jobDescription || '').trim();
    if (!trimmedJd) {
      setError('Enter a job description above before running semantic skills matching.');
      return;
    }

    const flatQuestions = Object.values(personalizedQuestions || {})
      .flat()
      .filter((q) => typeof q === 'string' && q.trim())
      .slice(0, 12);

    setIsMatching(true);
    setError(null);
    try {
      const result = await runSkillMatch({
        resumeId,
        jobDescription: trimmedJd,
        questions: flatQuestions,
      });
      setMatch(result);
    } catch (err) {
      setError(
        err?.message || 'Could not compute semantic skills match.'
      );
    } finally {
      setIsMatching(false);
    }
  };

  return (
    <Card padding="lg" className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <GitCompareArrows
              className="h-4 w-4 shrink-0 text-accent"
              strokeWidth={1.75}
            />
            <h2 className="text-base font-semibold text-ink">
              Skills Match (EmbeddingGemma 2)
            </h2>
            <StatusBadge tone="neutral">Semantic Overlap</StatusBadge>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Compares your extracted resume skills against the job description
            above using semantic embeddings.
          </p>
        </div>

        <Button
          variant="secondary"
          size="md"
          onClick={handleMatch}
          disabled={isMatching || isLoadingSaved}
          className="shrink-0 self-start sm:self-center"
        >
          {isMatching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Matching…
            </>
          ) : match ? (
            <>
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
              Re-run Match
            </>
          ) : (
            <>
              <GitCompareArrows className="h-4 w-4" strokeWidth={1.75} />
              Check Skills Match
            </>
          )}
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas/70 px-3 py-2 text-[11px] text-ink-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        <p className="leading-relaxed">
          Semantic similarity indicates wording overlap between resume skills
          and job requirements — it is <strong>not</strong> proof of competence
          and is never used alone to evaluate interview performance.
        </p>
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

      {match && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            {/* Matched */}
            <div className="min-w-0 space-y-2.5 rounded-xl border border-success/20 bg-success-soft/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-success">
                  Matched Skills
                </span>
                <StatusBadge tone="success">
                  {match.matchedSkills.length}
                </StatusBadge>
              </div>
              {match.matchedSkills.length > 0 ? (
                <ul className="space-y-2 text-xs text-ink">
                  {match.matchedSkills.map((item, idx) => (
                    <li key={idx} className="space-y-0.5 wrap-anywhere">
                      <div className="flex items-start gap-1.5 font-medium">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          strokeWidth={2}
                        />
                        <span>{item.requirement}</span>
                      </div>
                      <p className="pl-5 text-[11px] text-ink-secondary">
                        Overlaps with: {item.matchedWith}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">No strong matches found.</p>
              )}
            </div>

            {/* Partially Matched */}
            <div className="min-w-0 space-y-2.5 rounded-xl border border-accent-border bg-accent-soft/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-accent">
                  Partially Matched
                </span>
                <StatusBadge tone="accent">
                  {match.partiallyMatchedSkills.length}
                </StatusBadge>
              </div>
              {match.partiallyMatchedSkills.length > 0 ? (
                <ul className="space-y-2 text-xs text-ink">
                  {match.partiallyMatchedSkills.map((item, idx) => (
                    <li key={idx} className="space-y-0.5 wrap-anywhere">
                      <p className="font-medium">{item.requirement}</p>
                      <p className="text-[11px] text-ink-secondary">
                        Related skill: {item.matchedWith} — highlight direct
                        experience.
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">
                  No partial matches flagged.
                </p>
              )}
            </div>

            {/* Missing Requirements */}
            <div className="min-w-0 space-y-2.5 rounded-xl border border-warning/25 bg-warning-soft/40 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-warning">
                  Missing Requirements
                </span>
                <StatusBadge tone="warning">
                  {match.missingRequirements.length}
                </StatusBadge>
              </div>
              {match.missingRequirements.length > 0 ? (
                <ul className="space-y-2 text-xs text-ink">
                  {match.missingRequirements.map((item, idx) => (
                    <li key={idx} className="space-y-0.5 wrap-anywhere">
                      <p className="font-medium">{item.requirement}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {item.explanation}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-muted">
                  No missing requirements detected.
                </p>
              )}
            </div>
          </div>

          {match.practiceTopics?.length > 0 && (
            <div className="space-y-2 border-t border-border pt-4">
              <p className="text-xs font-semibold text-ink">
                Recommended Practice Topics
              </p>
              <div className="flex flex-wrap gap-1.5">
                {match.practiceTopics.map((topic) => (
                  <StatusBadge key={topic} tone="neutral">
                    {topic}
                  </StatusBadge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
