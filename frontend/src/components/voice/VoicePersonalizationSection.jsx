import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { Card } from '../Card';
import { Button } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { useAudioRecorder } from '../../hooks/useAudioRecorder';
import { formatDuration } from '../../utils/formatters';
import { notifyVoiceChanged } from '../report/ListenButton';
import {
  ALLOWED_VOICE_AUDIO_MIME_TYPES,
  CLONE_LANGUAGES,
  MAX_VOICE_AUDIO_BYTES,
  VOICE_CLONE_RECOMMENDED_RANGE,
  probeAudioDurationSeconds,
  validateVoiceSampleDuration,
} from '../../config/languages';
import {
  createClonedVoice,
  deleteClonedVoice,
  fetchCurrentVoice,
  speakWithClonedVoice,
} from '../../utils/voiceApi';

export function VoicePersonalizationSection({ sampleText = '' }) {
  const recorder = useAudioRecorder();
  const uploadInputRef = useRef(null);
  const previewUrlRef = useRef(null);

  const [voice, setVoice] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [voiceName, setVoiceName] = useState('My ConvoLift Voice');
  const [language, setLanguage] = useState('en-IN');
  const [consentChecked, setConsentChecked] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [previewAudioUrl, setPreviewAudioUrl] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [error, setError] = useState(null);

  const activeBlob = uploadedFile || recorder.audioBlob;
  const activeMime = uploadedFile?.type || recorder.mimeType || 'audio/webm';

  const cleanupPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewAudioUrl(null);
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

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError(null);
    setSuccessMessage(null);

    const baseMime = (file.type || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_VOICE_AUDIO_MIME_TYPES.includes(baseMime)) {
      setError(
        `Unsupported audio format (${baseMime || 'unknown'}). Allowed: WebM, WAV, MP3, MP4, OGG, AAC.`
      );
      return;
    }
    if (file.size === 0) {
      setError('The selected audio file is empty.');
      return;
    }
    if (file.size > MAX_VOICE_AUDIO_BYTES) {
      setError('Audio sample exceeds the 4 MB maximum file size limit.');
      return;
    }

    const duration = await probeAudioDurationSeconds(file);
    const durationErr = validateVoiceSampleDuration(duration);
    if (durationErr) {
      setError(durationErr);
      return;
    }

    if (recorder.status === 'stopped') {
      recorder.discardRecording();
    }
    setUploadedFile(file);
  };

  const handleCreate = async () => {
    if (!activeBlob || !consentChecked || isCreating) return;

    if (!uploadedFile && recorder.status === 'stopped') {
      const durationErr = validateVoiceSampleDuration(recorder.durationSeconds);
      if (durationErr) {
        setError(durationErr);
        return;
      }
    }

    setIsCreating(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const created = await createClonedVoice({
        audioBlob: activeBlob,
        mimeType: activeMime,
        name: voiceName,
        language,
        consent: consentChecked,
      });
      setVoice(created);
      notifyVoiceChanged();
      setUploadedFile(null);
      recorder.discardRecording();
      setConsentChecked(false);
      setSuccessMessage('Personalized voice created and saved to your account.');
    } catch (err) {
      setError({
        message:
          err?.message ||
          'Could not create cloned voice. Standard Bulbul playback remains available.',
        guidance: Array.isArray(err?.guidance) ? err.guidance : [],
        failedChecks: Array.isArray(err?.failedChecks) ? err.failedChecks : [],
        requestId: err?.requestId || null,
        attemptId: err?.attemptId || null,
      });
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
      setPreviewAudioUrl(url);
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
    setSuccessMessage(null);
    cleanupPreview();
    try {
      await deleteClonedVoice();
      setVoice(null);
      notifyVoiceChanged();
      setConfirmingDelete(false);
      setSuccessMessage('Personalized voice deleted. Standard Bulbul playback remains active.');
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
          <div className="min-w-0 space-y-1.5 leading-relaxed">
            <p className="font-medium wrap-anywhere">
              {typeof error === 'string' ? error : error.message}
            </p>
            {typeof error === 'object' && error.guidance?.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-4 text-ink-secondary">
                {error.guidance.map((reason, idx) => (
                  <li key={idx} className="wrap-anywhere">
                    {reason}
                  </li>
                ))}
              </ul>
            )}
            {typeof error === 'object' && error.failedChecks?.length > 0 && (
              <p className="text-[11px] text-ink-muted wrap-anywhere">
                Failed checks: {error.failedChecks.join(', ')}
              </p>
            )}
            {typeof error === 'object' &&
              (error.requestId || error.attemptId) && (
                <p className="text-[10px] text-ink-muted tabular-nums wrap-anywhere">
                  {error.requestId ? `Request ID: ${error.requestId}` : ''}
                  {error.requestId && error.attemptId ? ' · ' : ''}
                  {error.attemptId ? `Attempt ID: ${error.attemptId}` : ''}
                </p>
              )}
          </div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs text-success"
        >
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span className="min-w-0 leading-relaxed">{successMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading voice settings…</span>
        </div>
      ) : voice ? (
        <div className="space-y-3 rounded-lg border border-border bg-canvas p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

              {confirmingDelete ? (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting…' : 'Confirm Delete'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingDelete(false)}
                    disabled={isDeleting}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={isDeleting || isPreviewing}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Delete Voice
                </Button>
              )}
            </div>
          </div>

          {previewAudioUrl && (
            <div className="space-y-2 rounded-lg border border-border bg-surface p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge tone="success">Preview Ready</StatusBadge>
                <a
                  href={previewAudioUrl}
                  download="convolift-cloned-preview.wav"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-border-strong"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Download WAV
                </a>
              </div>
              <audio
                controls
                src={previewAudioUrl}
                className="w-full"
                preload="metadata"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 rounded-lg border border-border bg-canvas p-4">
          <div className="flex items-start gap-2 text-xs text-ink-secondary">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-success"
              strokeWidth={1.75}
            />
            <p className="leading-relaxed">
              Record or upload <strong>{VOICE_CLONE_RECOMMENDED_RANGE}</strong> of
              clean single-speaker speech (max 4 MB) to create a private voice
              profile via Sarvam Instant Voice Cloning. Your reference recording
              is never made public, and you can delete your cloned voice at any
              time.
            </p>
          </div>

          <input
            ref={uploadInputRef}
            type="file"
            accept={ALLOWED_VOICE_AUDIO_MIME_TYPES.join(',')}
            onChange={handleFileSelect}
            className="hidden"
            aria-label="Upload reference audio sample"
          />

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
                onClick={() => {
                  setUploadedFile(null);
                  setError(null);
                  recorder.startRecording();
                }}
                disabled={!recorder.isSupported || isCreating}
              >
                <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
                Record Reference ({VOICE_CLONE_RECOMMENDED_RANGE})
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
            <Button
              variant="secondary"
              size="sm"
              onClick={() => uploadInputRef.current?.click()}
              disabled={isCreating || recorder.status === 'recording'}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              Upload Audio
            </Button>
            {(recorder.status === 'stopped' || uploadedFile) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setUploadedFile(null);
                  recorder.discardRecording();
                }}
                disabled={isCreating}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                Clear Sample
              </Button>
            )}
          </div>

          {uploadedFile && (
            <p className="text-xs text-cyan wrap-anywhere">
              Selected file: {uploadedFile.name} (
              {Math.max(1, Math.round(uploadedFile.size / 1024))} KB)
            </p>
          )}

          {recorder.status === 'stopped' && recorder.audioUrl && (
            <div className="space-y-1">
              <span className="text-xs text-ink-secondary tabular-nums">
                Recorded {formatDuration(recorder.durationSeconds)}
              </span>
              <audio
                controls
                src={recorder.audioUrl}
                className="w-full"
                preload="metadata"
              />
            </div>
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
            disabled={!activeBlob || !consentChecked || isCreating}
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
