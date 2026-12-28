import { Calendar, Clock, Info } from 'lucide-react';
import { Card } from '../Card';
import { StatusBadge } from '../StatusBadge';
import { formatDuration, formatShortDate } from '../../utils/formatters';

export function ReportSummary({ report, sessionAudio }) {
  return (
    <Card padding="lg" className="space-y-6">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-muted">
            <StatusBadge tone="neutral">{report.category}</StatusBadge>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
              {formatShortDate(report.recordedAt)}
            </span>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
              {formatDuration(report.durationSeconds)}
            </span>
          </div>

          {report.question && (
            <p className="max-w-2xl text-base leading-snug font-semibold text-ink">
              “{report.question}”
            </p>
          )}

          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary">
            {report.summary}
          </p>
        </div>

        {/* Indicative Feedback Score */}
        <div className="flex shrink-0 flex-col gap-1 border-t border-border pt-4 sm:items-end sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8 sm:text-right">
          <span className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
            {report.scoreLabel || 'Indicative Feedback Score'}
          </span>
          {typeof report.overallScore === 'number' ? (
            <>
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="text-4xl font-semibold tracking-tight text-ink">
                  {report.overallScore}
                </span>
                <span className="text-sm text-ink-muted">/100</span>
              </div>
              <span className="max-w-[190px] text-[11px] leading-snug text-ink-muted">
                Informal practice indicator only — not a certified language test.
              </span>
            </>
          ) : (
            <>
              <span className="text-lg font-semibold text-ink-secondary">
                Not scored
              </span>
              <span className="max-w-[190px] text-[11px] leading-snug text-ink-muted">
                Scores are hidden when the answer cannot be reliably evaluated.
              </span>
            </>
          )}
        </div>
      </div>

      {/* Inline Session Audio Playback (when coming from Record) */}
      {sessionAudio?.audioUrl && (
        <div className="rounded-xl border border-border bg-canvas p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-secondary">
              Your recorded audio (stored locally in this session)
            </span>
            <StatusBadge tone="success">Session Audio</StatusBadge>
          </div>
          <audio
            controls
            src={sessionAudio.audioUrl}
            className="w-full"
            preload="metadata"
          >
            Your browser does not support audio playback.
          </audio>
        </div>
      )}

      {/* Live / Mock Data Disclosure */}
      <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-ink-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        <p className="leading-relaxed">
          {report.liveAnalysis ? (
            <>
              Transcript is from{' '}
              <span className="font-medium text-ink-secondary">
                Sarvam Saaras v4
              </span>{' '}
              and scores, grammar, vocabulary, improved answer, and
              recommendations are generated live by{' '}
              <span className="font-medium text-ink-secondary">
                Sarvam 105B
              </span>{' '}
              (linguistic evidence only — not vocal tone or body language).
            </>
          ) : report.liveTranscription ? (
            <>
              The transcript below is a{' '}
              <span className="font-medium text-ink-secondary">
                live transcription from Sarvam Saaras v4
              </span>
              . Analysis could not be completed yet — use Retry Analysis below
              to run Sarvam 105B on this transcript.
            </>
          ) : (
            <>
              All transcript highlights, scores, and suggestions below use{' '}
              <span className="font-medium text-ink-secondary">
                realistic mock data
              </span>{' '}
              for UI preview. Record a new answer to run the live Sarvam
              pipeline.
            </>
          )}
        </p>
      </div>
    </Card>
  );
}
