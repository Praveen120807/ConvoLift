import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import { formatDuration } from '../../utils/formatters';
import {
  createClonedVoice,
  deleteClonedVoice,
  fetchCurrentVoice,
  speakWithClonedVoice,
} from '../../utils/voiceApi';

const CLONE_LANGUAGES = [
  { code: 'en-IN', label: 'English (en-IN)' },
  { code: 'hi-IN', label: 'Hindi (hi-IN)' },
  { code: 'te-IN', label: 'Telugu (te-IN)' },
  { code: 'ta-IN', label: 'Tamil (ta-IN)' },
  { code: 'kn-IN', label: 'Kannada (kn-IN)' },
  { code: 'ml-IN', label: 'Malayalam (ml-IN)' },
  { code: 'mr-IN', label: 'Marathi (mr-IN)' },
  { code: 'bn-IN', label: 'Bengali (bn-IN)' },
  { code: 'gu-IN', label: 'Gujarati (gu-IN)' },
  { code: 'pa-IN', label: 'Punjabi (pa-IN)' },
  { code: 'od-IN', label: 'Odia (od-IN)' },
];

export function VoicePersonalizationSection({ sampleText = '' }) {
  const recorder = useAudioRecorder();
  const previewAudioRef = useRef(null);
  const previewUrlRef = useRef(null);

  const [voice, setVoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [voiceName, setVoiceName] = useState('My ConvoLift Voice');
  const [language, setLanguage] = useState('en-IN');
  const [consentChecked, setConsentChecked] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);

  const cleanupPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    let active = true;
    fetchCurrentVoice()
      .then((saved) => {
        if (active) setVoice(saved);
      })
      .catch(() => {
        // Non-blocking optional beta feature
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
      cleanupPreview();
    };
  }, []);

  const handleCreate = async () => {
    if (!recorder.audioBlob || !consentChecked || isCreating) return;
    setIsCreating(true);
    setError(null);
    try {
      const created = await createClonedVoice({
        audioBlob: recorder.audioBlob,
        mimeType: recorder.mimeType,
        name: voiceName,
        language,
        consent: consentChecked,
      });
      setVoice(created);
      recorder.discardRecording();
      setConsentChecked(false);
    } catch (err) {
      setError(
        err?.message ||
          'Could not create cloned voice. Standard Bulbul playback remains available.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handlePreview = async () => {
    if (!voice || isPreviewing) return;
    setIsPreviewing(true);
    setError(null);
    cleanupPreview();
    try {
      const textToSpeak =
        sampleText && sampleText.trim().length > 0
          ? sampleText.trim().slice(0, 950)
          : 'This is a preview of your personalized ConvoLift feedback voice.';
      const blob = await speakWithClonedVoice({
        text: textToSpeak,
        language: voice.language || 'en-IN',
      });
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      const audio = new Audio(url);
      previewAudioRef.current = audio;
      await audio.play();
    } catch (err) {
      cleanupPreview();
      setError(
        err?.message ||
          'Could not play cloned voice preview. Use standard Bulbul playback above.'
      );
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleDelete = async () => {
    if (!voice || isDeleting) return;
    setIsDeleting(true);
    setError(null);
    cleanupPreview();
    try {
      await deleteClonedVoice();
      setVoice(null);
    } catch (err) {
      setError(err?.message || 'Could not delete your cloned voice.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Volume2 className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-ink">
              Voice Personalization (Optional · Beta)
            </h3>
            {voice && <StatusBadge tone="success">Saved Voice</StatusBadge>}
          </div>
          <p className="text-xs leading-relaxed text-ink-muted">
            Optionally clone your own voice to hear spoken feedback. Standard{' '}
            <span className="font-medium text-ink-secondary">Bulbul v4 Flash</span>{' '}
            playback remains the default.
          </p>
        </div>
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

      {isLoading ? (
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading voice settings…</span>
        </div>
      ) : voice ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm font-semibold text-ink wrap-anywhere">
              {voice.name}
            </p>
            <p className="text-xs text-ink-muted">
              Language: {voice.language} · Consent recorded
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePreview}
              disabled={isPreviewing || isDeleting}
            >
              {isPreviewing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {sampleText ? 'Preview Feedback' : 'Preview'}
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting || isPreviewing}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              {isDeleting ? 'Deleting…' : 'Delete Voice'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-lg border border-border bg-canvas p-4">
          <div className="flex items-start gap-2 text-xs text-ink-secondary">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-success"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              Record <strong>10–15 seconds</strong> of clean speech to create a
              private voice profile via Sarvam Instant Voice Cloning. Your
              reference recording is never made public, and you can delete your
              cloned voice at any time.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="clone-voice-name"
                className="block text-xs font-medium text-ink"
              >
                Voice name
              </label>
              <input
                id="clone-voice-name"
                type="text"
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                disabled={isCreating}
                className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="clone-voice-lang"
                className="block text-xs font-medium text-ink"
              >
                Reference language
              </label>
              <select
                id="clone-voice-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={isCreating}
                className="w-full rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              >
                {CLONE_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(recorder.status === 'idle' || recorder.status === 'error') && (
              <Button
                variant="secondary"
                size="sm"
                onClick={recorder.startRecording}
                disabled={!recorder.isSupported || isCreating}
              >
                <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
                Record Reference (10–15s)
              </Button>
            )}
            {(recorder.status === 'recording' ||
              recorder.status === 'paused') && (
              <Button
                variant="primary"
                size="sm"
                onClick={recorder.stopRecording}
              >
                <Square className="h-3 w-3 fill-current" />
                Stop ({formatDuration(recorder.durationSeconds)})
              </Button>
            )}
            {recorder.status === 'stopped' && (
              <>
                <span className="text-xs text-ink-secondary tabular-nums">
                  Recorded {formatDuration(recorder.durationSeconds)}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={recorder.discardRecording}
                  disabled={isCreating}
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Re-record
                </Button>
              </>
            )}
          </div>

          {recorder.status === 'stopped' && recorder.audioUrl && (
            <audio
              controls
              src={recorder.audioUrl}
              className="w-full"
              preload="metadata"
            />
          )}

          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              disabled={isCreating}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-accent"
            />
            <span>
              I confirm that I own this voice or have explicit permission to
              clone it, and I authorize using this recording solely for my
              private ConvoLift feedback voice.
            </span>
          </label>

          <Button
            variant="accent"
            size="sm"
            onClick={handleCreate}
            disabled={!recorder.audioBlob || !consentChecked || isCreating}
          >
            {isCreating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Creating voice…
              </>
            ) : (
              'Create Cloned Voice'
            )}
          </Button>
        </div>
      )}
    </Card>
  );
}
