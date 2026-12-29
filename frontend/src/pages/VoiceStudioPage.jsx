import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { synthesizeSpeechAudio } from '../utils/audioApi';
import {
  createClonedVoice,
  deleteClonedVoice,
  fetchCurrentVoice,
  speakWithClonedVoice,
} from '../utils/voiceApi';
import { formatDuration, formatShortDate } from '../utils/formatters';
import { validateSpeakableText } from '../utils/speechText';
import { cn } from '../utils/cn';
import {
  ALLOWED_VOICE_AUDIO_MIME_TYPES as ALLOWED_MIME_TYPES,
  BULBUL_LANGUAGES,
  CLONE_LANGUAGES,
  MAX_VOICE_AUDIO_BYTES as MAX_AUDIO_BYTES,
  VOICE_CLONE_RECOMMENDED_RANGE,
  probeAudioDurationSeconds,
  validateVoiceSampleDuration,
} from '../config/languages';

export function VoiceStudioPage() {
  const recorder = useAudioRecorder();
  const uploadInputRef = useRef(null);
  const generatedUrlRef = useRef(null);
  const previewUrlRef = useRef(null);
  const previewAudioRef = useRef(null);
  const generatingRef = useRef(false);

  const [savedVoice, setSavedVoice] = useState(null);
  const [isLoadingVoice, setIsLoadingVoice] = useState(true);
  const [selectedMode, setSelectedMode] = useState('bulbul'); // 'bulbul' | 'cloned'

  // Create voice form state
  const [uploadedFile, setUploadedFile] = useState(null);
  const [voiceName, setVoiceName] = useState('My ConvoLift Voice');
  const [cloneLang, setCloneLang] = useState('en-IN');
  const [consent, setConsent] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [createSuccess, setCreateSuccess] = useState(null);

  // My voice actions state
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [voiceError, setVoiceError] = useState(null);

  // Speech generator state
  const [speechText, setSpeechText] = useState(
    'I am passionate about building reliable full-stack applications and continuously improving my communication skills.'
  );
  const [speechLang, setSpeechLang] = useState('en-IN');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState(null);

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

  const cleanupGenerated = () => {
    if (generatedUrlRef.current) {
      URL.revokeObjectURL(generatedUrlRef.current);
      generatedUrlRef.current = null;
    }
    setGeneratedAudioUrl(null);
  };

  const refreshVoice = async () => {
    setIsLoadingVoice(true);
    setVoiceError(null);
    try {
      const current = await fetchCurrentVoice();
      setSavedVoice(current);
      if (!current && selectedMode === 'cloned') {
        setSelectedMode('bulbul');
      }
    } catch (err) {
      setVoiceError(err?.message || 'Could not load your saved voice.');
    } finally {
      setIsLoadingVoice(false);
    }
  };

  useEffect(() => {
    refreshVoice();
    return () => {
      cleanupPreview();
      cleanupGenerated();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxChars = selectedMode === 'cloned' ? 1000 : 2500;
  const activeLanguageOptions =
    selectedMode === 'cloned' ? CLONE_LANGUAGES : BULBUL_LANGUAGES;
  const activeBlob = uploadedFile || recorder.audioBlob;
  const activeMime = uploadedFile?.type || recorder.mimeType || 'audio/webm';

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setCreateError(null);
    setCreateSuccess(null);

    const baseMime = (file.type || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(baseMime)) {
      setCreateError(
        `Unsupported audio format (${baseMime || 'unknown'}). Allowed: WebM, WAV, MP3, MP4, OGG, AAC.`
      );
      return;
    }
    if (file.size === 0) {
      setCreateError('The selected audio file is empty.');
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setCreateError('Audio sample exceeds the 4 MB maximum file size limit.');
      return;
    }

    const duration = await probeAudioDurationSeconds(file);
    const durationErr = validateVoiceSampleDuration(duration);
    if (durationErr) {
      setCreateError(durationErr);
      return;
    }

    if (recorder.status === 'stopped') {
      recorder.discardRecording();
    }
    setUploadedFile(file);
  };

  const handleCreateVoice = async () => {
    if (!activeBlob || !consent || isCreating) return;

    if (!uploadedFile && recorder.status === 'stopped') {
      const durationErr = validateVoiceSampleDuration(recorder.durationSeconds);
      if (durationErr) {
        setCreateError(durationErr);
        return;
      }
    }

    setIsCreating(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      await createClonedVoice({
        audioBlob: activeBlob,
        mimeType: activeMime,
        name: voiceName,
        language: cloneLang,
        consent,
      });
      setCreateSuccess('Personalized voice created and saved to your account.');
      setUploadedFile(null);
      recorder.discardRecording();
      setConsent(false);
      await refreshVoice();
    } catch (err) {
      setCreateError({
        message:
          err?.message ||
          'Could not create cloned voice. Check beta access and try again.',
        guidance: Array.isArray(err?.guidance) ? err.guidance : [],
        failedChecks: Array.isArray(err?.failedChecks) ? err.failedChecks : [],
        requestId: err?.requestId || null,
        attemptId: err?.attemptId || null,
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handlePreviewVoice = async () => {
    if (!savedVoice || isPreviewing) return;
    setIsPreviewing(true);
    setVoiceError(null);
    cleanupPreview();
    try {
      const blob = await speakWithClonedVoice({
        text: 'Hello! This is a preview of your personalized ConvoLift voice.',
        language: savedVoice.language || 'en-IN',
      });
      const url = URL.createObjectURL(blob);
      previewUrlRef.current = url;
      const audio = new Audio(url);
      previewAudioRef.current = audio;
      await audio.play();
    } catch (err) {
      cleanupPreview();
      setVoiceError(err?.message || 'Could not preview your cloned voice.');
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleDeleteVoice = async () => {
    if (!savedVoice || isDeleting) return;
    setIsDeleting(true);
    setVoiceError(null);
    cleanupPreview();
    try {
      await deleteClonedVoice();
      setConfirmingDelete(false);
      setCreateSuccess(null);
      await refreshVoice();
    } catch (err) {
      setVoiceError(err?.message || 'Could not delete your cloned voice.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateSpeech = async () => {
    if (generatingRef.current || isGenerating) return;
    const check = validateSpeakableText(speechText, { maxLength: maxChars });
    if (!check.valid) {
      setGenError(check.reason || 'Please enter speakable interview text.');
      return;
    }

    generatingRef.current = true;
    setIsGenerating(true);
    setGenError(null);
    cleanupGenerated();

    try {
      const blob =
        selectedMode === 'cloned'
          ? await speakWithClonedVoice({ text: check.text, language: speechLang })
          : await synthesizeSpeechAudio({ text: check.text, language: speechLang });

      const url = URL.createObjectURL(blob);
      generatedUrlRef.current = url;
      setGeneratedAudioUrl(url);
    } catch (err) {
      setGenError(
        err?.message || 'Could not generate speech. Please try again.'
      );
    } finally {
      generatingRef.current = false;
      setIsGenerating(false);
    }
  };

  const handleSelectMode = (mode) => {
    if (mode === 'cloned' && !savedVoice) return;
    setSelectedMode(mode);
    setGenError(null);
    const validCodes = (
      mode === 'cloned' ? CLONE_LANGUAGES : BULBUL_LANGUAGES
    ).map((l) => l.code);
    if (!validCodes.includes(speechLang)) {
      setSpeechLang('en-IN');
    }
  };

  return (
    <div className="space-y-8">
      {/* Section A: Page Header */}
      <PageHeader
        eyebrow="Personalized Audio"
        title="Voice Studio"
        description="Make your interview improvements sound more personal. Generate speech using standard AI voices or your personalized voice."
        action={
          <StatusBadge
            tone={
              isLoadingVoice
                ? 'neutral'
                : savedVoice
                  ? 'success'
                  : 'cyan'
            }
          >
            {isLoadingVoice
              ? 'Checking voice…'
              : savedVoice
                ? 'Personalized Voice Ready'
                : 'Standard Voice Available'}
          </StatusBadge>
        }
      />

      {/* Section B: Voice Selection */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-tight text-ink">
          Choose speech voice
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => handleSelectMode('bulbul')}
            className={cn(
              'flex flex-col justify-between gap-3 rounded-xl border p-5 text-left transition-all duration-150',
              selectedMode === 'bulbul'
                ? 'border-accent bg-accent-soft/60'
                : 'border-border bg-surface hover:border-border-strong'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-border bg-cyan-soft text-cyan">
                  <Volume2 className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Standard AI Voice
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Sarvam Bulbul v4 Flash
                  </p>
                </div>
              </div>
              <StatusBadge tone="cyan">Default</StatusBadge>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Generate natural AI speech using the standard voice across English,
              Telugu, and Hindi (up to 2,500 characters).
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('cloned')}
            disabled={!savedVoice}
            className={cn(
              'flex flex-col justify-between gap-3 rounded-xl border p-5 text-left transition-all duration-150',
              selectedMode === 'cloned'
                ? 'border-accent bg-accent-soft/60'
                : 'border-border bg-surface hover:border-border-strong',
              !savedVoice && 'cursor-not-allowed opacity-70'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent-border bg-accent-soft text-[#c4b5fd]">
                  <AudioLines className="h-4 w-4" strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    My Personalized Voice
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Sarvam Instant Voice Cloning (Beta)
                  </p>
                </div>
              </div>
              <StatusBadge tone={savedVoice ? 'success' : 'neutral'}>
                {savedVoice ? 'Ready' : 'Not Created'}
              </StatusBadge>
            </div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {savedVoice
                ? `Active voice: ${savedVoice.name} (${savedVoice.language}). Generate speech up to 1,000 characters.`
                : 'Create a consented cloned voice below to unlock personalized speech generation.'}
            </p>
          </button>
        </div>
      </section>

      {/* Section C: Speech Generator Workspace */}
      <Card padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <h2 className="text-base font-semibold text-ink">
                Speech Generator
              </h2>
            </div>
            <p className="text-xs text-ink-secondary">
              Selected voice:{' '}
              <span className="font-medium text-ink">
                {selectedMode === 'cloned' && savedVoice
                  ? `${savedVoice.name} (Cloned)`
                  : 'Standard AI Voice (Bulbul v4 Flash)'}
              </span>
            </p>
          </div>
          <span className="text-xs text-ink-muted tabular-nums">
            {speechText.length} / {maxChars}
          </span>
        </div>

        <div className="space-y-3">
          <textarea
            rows={4}
            value={speechText}
            onChange={(e) => setSpeechText(e.target.value)}
            placeholder="Enter an improved interview answer or sentence to speak…"
            disabled={isGenerating}
            className="w-full rounded-lg border border-border bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none disabled:opacity-60"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              aria-label="Speech output language"
              value={speechLang}
              onChange={(e) => setSpeechLang(e.target.value)}
              disabled={isGenerating}
              className="rounded-lg border border-border bg-surface-subtle px-3 py-2 text-xs font-medium text-ink focus:border-accent focus:outline-none"
            >
              {activeLanguageOptions.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            <Button
              variant="primary"
              size="md"
              onClick={handleGenerateSpeech}
              disabled={isGenerating || !speechText.trim()}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" strokeWidth={1.75} />
                  Generate Speech
                </>
              )}
            </Button>
          </div>
        </div>

        {genError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-ink"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger"
              strokeWidth={2}
            />
            <span className="min-w-0 leading-relaxed wrap-anywhere">
              {genError}
            </span>
          </div>
        )}

        {generatedAudioUrl && (
          <div className="space-y-3 rounded-xl border border-border bg-canvas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge tone="success">Generated Audio Ready</StatusBadge>
              <a
                href={generatedAudioUrl}
                download={`convolift-${selectedMode}.wav`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-subtle px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-border-strong"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                Download WAV
              </a>
            </div>
            <audio
              controls
              src={generatedAudioUrl}
              className="w-full"
              preload="metadata"
            />
          </div>
        )}
      </Card>

      {/* Section D: My Voices */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-ink">
            My Voices
          </h2>
          <span className="text-xs text-ink-muted">
            Backend supports 1 active cloned voice per account
          </span>
        </div>

        {voiceError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-ink"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger"
              strokeWidth={2}
            />
            <span className="min-w-0 leading-relaxed wrap-anywhere">
              {voiceError}
            </span>
          </div>
        )}

        {isLoadingVoice ? (
          <Card padding="md" className="flex items-center gap-2 text-xs text-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
            <span>Loading saved voices…</span>
          </Card>
        ) : !savedVoice ? (
          <Card padding="md" className="text-xs text-ink-secondary">
            No personalized voice created yet. Use the form below to create your
            consented voice profile.
          </Card>
        ) : (
          <Card
            padding="md"
            className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-ink wrap-anywhere">
                  {savedVoice.name}
                </p>
                <StatusBadge tone="success">Active</StatusBadge>
              </div>
              <p className="text-xs text-ink-secondary">
                Language: {savedVoice.language} · Created{' '}
                {formatShortDate(savedVoice.createdAt)} · Consent confirmed
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handlePreviewVoice}
                disabled={isPreviewing || isDeleting}
              >
                {isPreviewing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Previewing…
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Preview
                  </>
                )}
              </Button>

              {confirmingDelete ? (
                <>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleDeleteVoice}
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
                  Delete
                </Button>
              )}
            </div>
          </Card>
        )}
      </section>

      {/* Section E: Create My Voice */}
      <Card padding="lg" className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink">
            {savedVoice ? 'Replace My Voice' : 'Create My Voice'}
          </h2>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Record or upload <strong>{VOICE_CLONE_RECOMMENDED_RANGE}</strong> of clean,
            single-speaker audio. Supported formats: WebM, WAV, MP3, MP4, OGG,
            AAC (max 4 MB).
          </p>
        </div>

        <input
          ref={uploadInputRef}
          type="file"
          accept={ALLOWED_MIME_TYPES.join(',')}
          onChange={handleFileSelect}
          className="hidden"
          aria-label="Upload reference audio sample"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="vs-voice-name"
              className="block text-xs font-medium text-ink"
            >
              Voice name
            </label>
            <input
              id="vs-voice-name"
              type="text"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              disabled={isCreating}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="vs-voice-lang"
              className="block text-xs font-medium text-ink"
            >
              Reference language
            </label>
            <select
              id="vs-voice-lang"
              value={cloneLang}
              onChange={(e) => setCloneLang(e.target.value)}
              disabled={isCreating}
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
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
                recorder.startRecording();
              }}
              disabled={!recorder.isSupported || isCreating}
            >
              <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
              Record Sample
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
          <audio
            controls
            src={recorder.audioUrl}
            className="w-full"
            preload="metadata"
          />
        )}

        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas px-3.5 py-3 text-xs text-ink-secondary">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-success"
            strokeWidth={1.75}
          />
          <p className="leading-relaxed">
            Your audio sample is sent strictly to Sarvam AI to create your
            private voice profile. It is never stored in browser storage, never
            exposed publicly, and can be deleted at any time above.
          </p>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            disabled={isCreating}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-accent"
          />
          <span>
            I confirm that I own this voice or have explicit permission to clone
            it, and I understand how the uploaded sample will be used.
          </span>
        </label>

        {createError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-ink"
          >
            <AlertCircle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger"
              strokeWidth={2}
            />
            <div className="min-w-0 space-y-1.5 leading-relaxed">
              <p className="font-medium wrap-anywhere">
                {typeof createError === 'string'
                  ? createError
                  : createError.message}
              </p>
              {typeof createError === 'object' &&
                createError.guidance?.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-ink-secondary">
                    {createError.guidance.map((reason, idx) => (
                      <li key={idx} className="wrap-anywhere">
                        {reason}
                      </li>
                    ))}
                  </ul>
                )}
              {typeof createError === 'object' &&
                createError.failedChecks?.length > 0 && (
                  <p className="text-[11px] text-ink-muted wrap-anywhere">
                    Failed checks: {createError.failedChecks.join(', ')}
                  </p>
                )}
              {typeof createError === 'object' &&
                (createError.requestId || createError.attemptId) && (
                  <p className="text-[10px] text-ink-muted tabular-nums wrap-anywhere">
                    {createError.requestId
                      ? `Request ID: ${createError.requestId}`
                      : ''}
                    {createError.requestId && createError.attemptId ? ' · ' : ''}
                    {createError.attemptId
                      ? `Attempt ID: ${createError.attemptId}`
                      : ''}
                  </p>
                )}
            </div>
          </div>
        )}

        {createSuccess && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-success/25 bg-success-soft px-3.5 py-2.5 text-xs text-success"
          >
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>{createSuccess}</span>
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          onClick={handleCreateVoice}
          disabled={!activeBlob || !consent || isCreating}
        >
          {isCreating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating Voice…
            </>
          ) : savedVoice ? (
            'Replace Voice'
          ) : (
            'Create Voice'
          )}
        </Button>
      </Card>
    </div>
  );
}
