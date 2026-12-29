import { useState } from 'react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { ALL_LANGUAGES } from '../../config/languages';
import { cn } from '../../utils/cn';

const getLanguageLabel = (code) => {
  if (!code) return null;
  const entry = ALL_LANGUAGES.find((l) => l.code === code);
  return entry ? `${entry.name} (${entry.code})` : code;
};

const ISSUE_META = {
  grammar: {
    label: 'Grammar',
    tone: 'warning',
    highlight: 'border-l-warning bg-warning-soft/40',
  },
  vocabulary: {
    label: 'Vocabulary',
    tone: 'accent',
    highlight: 'border-l-accent bg-accent-soft/45',
  },
  filler: {
    label: 'Filler words',
    tone: 'neutral',
    highlight: 'border-l-border-strong bg-surface-subtle/70',
  },
};

export function TranscriptSection({ transcript = [], liveTranscription = null }) {
  const [showHighlightsOnly, setShowHighlightsOnly] = useState(false);

  if (liveTranscription) {
    const langLabel = getLanguageLabel(liveTranscription.languageCode);
    return (
      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-ink">
              Transcript
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Original verbatim transcript returned by{' '}
              {liveTranscription.provider || 'Sarvam Saaras v4'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {langLabel && (
              <StatusBadge tone="neutral">
                {langLabel}
                {liveTranscription.detectedLanguageMode === 'auto' ? ' · Auto' : ''}
              </StatusBadge>
            )}
            <StatusBadge tone="success">
              Live · {liveTranscription.provider || 'Sarvam Saaras v4'}
            </StatusBadge>
          </div>
        </div>

        <Card padding="lg" className="space-y-4">
          {liveTranscription.transcript.trim().length > 0 ? (
            <p
              dir="auto"
              className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-ink"
            >
              {liveTranscription.transcript}
            </p>
          ) : (
            <p className="text-sm text-ink-muted">
              Sarvam returned an empty transcript for this recording.
            </p>
          )}

          {liveTranscription.englishTranslation && (
            <div className="space-y-1.5 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink">
                  English Translation (for evaluation reference)
                </span>
                <StatusBadge tone="cyan">
                  {liveTranscription.translationProvider || 'Sarvam Translate v1'}
                </StatusBadge>
              </div>
              <p className="text-xs text-ink-muted">
                Translated from {getLanguageLabel(liveTranscription.translationSourceLanguage) || liveTranscription.languageCode}. This is not your verbatim transcript.
              </p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere text-ink-secondary">
                {liveTranscription.englishTranslation}
              </p>
            </div>
          )}

          {liveTranscription.translationError && (
            <div
              role="alert"
              className="rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink"
            >
              {typeof liveTranscription.translationError === 'object'
                ? liveTranscription.translationError.message
                : liveTranscription.translationError}{' '}
              Original transcript preserved above.
            </div>
          )}
        </Card>
      </section>
    );
  }

  const visibleSentences = showHighlightsOnly
    ? transcript.filter((sentence) => sentence.issues?.length > 0)
    : transcript;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            Transcript
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Sentences with feedback notes are highlighted so you can scan areas
            to tighten first.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHighlightsOnly((prev) => !prev)}
          className={cn(
            'self-start rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:self-auto',
            showHighlightsOnly
              ? 'border-accent-border bg-accent-soft text-accent'
              : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
          )}
        >
          {showHighlightsOnly ? 'Show full transcript' : 'Highlights only'}
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <span className="mr-1 font-medium text-ink-secondary">Legend:</span>
        <StatusBadge tone="warning">Grammar</StatusBadge>
        <StatusBadge tone="accent">Vocabulary</StatusBadge>
        <StatusBadge tone="neutral">Filler words</StatusBadge>
      </div>

      <Card padding="none" className="divide-y divide-border overflow-hidden">
        {visibleSentences.length > 0 ? (
          visibleSentences.map((sentence) => {
            const primaryIssue = sentence.issues?.[0];
            const meta = primaryIssue ? ISSUE_META[primaryIssue] : null;
            const hasIssues = Boolean(meta);

            return (
              <div
                key={sentence.id}
                className={cn(
                  'border-l-[3px] px-4 py-3.5 sm:px-5 sm:py-4',
                  hasIssues ? meta.highlight : 'border-l-transparent bg-surface'
                )}
              >
                <p className="text-sm leading-relaxed text-ink wrap-anywhere">
                  {sentence.text}
                </p>

                {hasIssues && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {sentence.issues.map((issueKey) => {
                      const issueMeta = ISSUE_META[issueKey];
                      if (!issueMeta) return null;
                      return (
                        <StatusBadge key={issueKey} tone={issueMeta.tone}>
                          {issueMeta.label}
                        </StatusBadge>
                      );
                    })}
                    {sentence.note && (
                      <span className="text-xs text-ink-secondary wrap-anywhere">
                        {sentence.note}
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-6 text-center text-sm text-ink-muted">
            No highlighted sentences found in this transcript.
          </div>
        )}
      </Card>
    </section>
  );
}
