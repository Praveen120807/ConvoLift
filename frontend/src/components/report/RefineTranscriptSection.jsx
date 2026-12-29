import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import {
  fetchDictateRefinement,
  refineTranscriptWithDictate,
} from '../../utils/dictateApi';

/**
 * Lightweight word-level LCS diff to highlight differences between original
 * and refined transcripts without adding external diff dependencies.
 */
function computeWordDiff(originalText = '', refinedText = '') {
  const a = String(originalText).trim().split(/\s+/).filter(Boolean);
  const b = String(refinedText).trim().split(/\s+/).filter(Boolean);

  // Guard against huge inputs
  if (a.length * b.length > 40000) {
    return {
      originalTokens: a.map((text) => ({ text, changed: false })),
      refinedTokens: b.map((text) => ({ text, changed: false })),
    };
  }

  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const originalTokens = [];
  const refinedTokens = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      originalTokens.push({ text: a[i], changed: false });
      refinedTokens.push({ text: b[j], changed: false });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      originalTokens.push({ text: a[i], changed: true });
      i++;
    } else {
      refinedTokens.push({ text: b[j], changed: true });
      j++;
    }
  }
  while (i < m) {
    originalTokens.push({ text: a[i], changed: true });
    i++;
  }
  while (j < n) {
    refinedTokens.push({ text: b[j], changed: true });
    j++;
  }

  return { originalTokens, refinedTokens };
}

export function RefineTranscriptSection({
  sessionId = null,
  originalSaarasTranscript = '',
  languageCode = 'en-IN',
  sessionAudioBlob = null,
}) {
  const fileInputRef = useRef(null);
  const [refinement, setRefinement] = useState(null);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    setIsLoadingSaved(true);
    fetchDictateRefinement(sessionId)
      .then((saved) => {
        if (active && saved) setRefinement(saved);
      })
      .catch(() => {
        // Non-blocking: optional feature
      })
      .finally(() => {
        if (active) setIsLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  const runRefinement = async (blob, fileName = 'recording.webm') => {
    if (!blob || isRefining) return;
    setIsRefining(true);
    setError(null);
    try {
      const saved = await refineTranscriptWithDictate({
        audioBlob: blob,
        fileName,
        sessionId,
        languageCode: languageCode || 'en-IN',
      });
      setRefinement(saved);
    } catch (err) {
      setError(
        err?.message || 'Could not refine transcript with Sarvam Dictate.'
      );
    } finally {
      setIsRefining(false);
    }
  };

  const handleRefineClick = () => {
    if (sessionAudioBlob) {
      runRefinement(sessionAudioBlob, 'recording.webm');
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    runRefinement(file, file.name || 'recording.webm');
  };

  const diff = useMemo(() => {
    if (!refinement) return null;
    const base = refinement.originalTranscript || originalSaarasTranscript;
    return computeWordDiff(base, refinement.refinedText);
  }, [originalSaarasTranscript, refinement]);

  const isDegraded = Boolean(refinement?.degraded);

  return (
    <Card padding="md" className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select audio file for Dictate refinement"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">
              Optional Transcript Refinement (Sarvam Dictate)
            </h3>
            {refinement && (
              <StatusBadge tone={isDegraded ? 'warning' : 'success'}>
                {isDegraded ? 'Degraded Fallback' : 'Refined'}
              </StatusBadge>
            )}
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            Preview a cleaned version side by side. Your original{' '}
            <span className="font-medium text-ink-secondary">Saaras v4</span>{' '}
            transcript above remains the source of truth for AI evaluation.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleRefineClick}
          disabled={isRefining || isLoadingSaved}
          className="shrink-0 self-start sm:self-center"
        >
          {isRefining ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Refining…
            </>
          ) : refinement ? (
            <>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              Retry Refine
            </>
          ) : sessionAudioBlob ? (
            <>
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              Refine Transcript
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              Upload Audio to Refine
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

      {refinement && (
        <div className="space-y-4">
          {isDegraded && (
            <div
              role="alert"
              className="rounded-lg border border-warning/30 bg-warning-soft/70 px-3.5 py-2.5 text-xs leading-relaxed text-ink wrap-anywhere"
            >
              <span className="font-semibold">Degraded status:</span> Dictate
              cleaning fell back to the raw transcript ({refinement.degraded}).
              You can retry refinement above.
            </div>
          )}

          {/* Side-by-side comparison with diff highlights */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-border bg-canvas p-3.5">
              <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Original Transcript (Saaras / Raw)
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary wrap-anywhere">
                {diff?.originalTokens.map((tok, idx) => (
                  <span
                    key={idx}
                    className={
                      tok.changed
                        ? 'mr-1 inline rounded bg-warning-soft px-1 text-warning line-through decoration-warning/60'
                        : 'mr-1'
                    }
                  >
                    {tok.text}
                  </span>
                ))}
              </p>
            </div>

            <div className="min-w-0 rounded-lg border border-success/20 bg-success-soft/45 p-3.5">
              <p className="text-[11px] font-medium tracking-wide text-success uppercase">
                Refined Transcript (Dictate)
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink wrap-anywhere">
                {diff?.refinedTokens.map((tok, idx) => (
                  <span
                    key={idx}
                    className={
                      tok.changed
                        ? 'mr-1 inline rounded bg-success-soft px-1 font-medium text-success'
                        : 'mr-1'
                    }
                  >
                    {tok.text}
                  </span>
                ))}
              </p>
            </div>
          </div>

          {/* Detected corrections metadata */}
          {refinement.corrections?.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                Detected Corrections ({refinement.corrections.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {refinement.corrections.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-xs wrap-anywhere"
                  >
                    <span className="text-ink-muted line-through">
                      {c.heard}
                    </span>{' '}
                    <span className="text-ink-muted">→</span>{' '}
                    <span className="font-medium text-ink">{c.wrote}</span>
                    {c.source && (
                      <span className="ml-1.5 text-[10px] text-ink-muted uppercase">
                        ({c.source})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
