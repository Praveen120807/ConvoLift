import { useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Mic,
  Pause,
  Play,
  Square,
  RotateCcw,
  ArrowRight,
  Clock,
  AlertCircle,
  Loader2,
  Check,
  Info,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { INTERVIEW_PROMPTS, QUESTION_CATEGORIES } from '../data/questions';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { useSession } from '../context/SessionContext';
import {
  createInterviewSession,
  transcribeAudioRecording,
} from '../utils/audioApi';
import { formatDuration } from '../utils/formatters';
import { ALL_LANGUAGES } from '../config/languages';
import { cn } from '../utils/cn';

const STATUS_META = {
  idle: { label: 'Ready', tone: 'neutral' },
  requesting: { label: 'Requesting mic…', tone: 'accent' },
  recording: { label: 'Recording', tone: 'warning' },
  paused: { label: 'Paused', tone: 'neutral' },
  stopped: { label: 'Recorded', tone: 'success' },
  error: { label: 'Error', tone: 'warning' },
};

export function RecordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const customPrompt = location.state?.customPrompt ?? null;
  const {
    activeSessionId,
    setActiveSessionId,
    clearActiveSessionId,
    saveSubmission,
  } = useSession();
  const recorder = useAudioRecorder();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [practiceLanguage, setPracticeLanguage] = useState('auto');
  const [selectedPromptId, setSelectedPromptId] = useState(
    customPrompt?.id ?? INTERVIEW_PROMPTS[0]?.id ?? null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState('');
  const [transcriptionError, setTranscriptionError] = useState(null);
  const [sessionError, setSessionError] = useState(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // Monotonic attempt token prevents stale async responses from overwriting a newer session
  const sessionAttemptRef = useRef(0);
  const creatingSessionRef = useRef(false);

  const filteredPrompts = useMemo(() => {
    if (selectedCategory === 'All') return INTERVIEW_PROMPTS;
    return INTERVIEW_PROMPTS.filter(
      (item) => item.category === selectedCategory
    );
  }, [selectedCategory]);

  const allPrompts = useMemo(
    () =>
      customPrompt
        ? [customPrompt, ...INTERVIEW_PROMPTS]
        : INTERVIEW_PROMPTS,
    [customPrompt]
  );

  const selectedPrompt = useMemo(
    () =>
      allPrompts.find((item) => item.id === selectedPromptId) ?? null,
    [allPrompts, selectedPromptId]
  );

  const isActiveRecording =
    recorder.status === 'recording' ||
    recorder.status === 'paused' ||
    recorder.status === 'requesting';

  const statusMeta = STATUS_META[recorder.status] || STATUS_META.idle;
  const targetDuration = selectedPrompt?.durationSeconds ?? 120;
  const progressPercent = Math.min(
    100,
    Math.round((recorder.durationSeconds / targetDuration) * 100)
  );

  const startBackendSession = async (prompt) => {
    if (!prompt || creatingSessionRef.current) return;

    const attemptId = ++sessionAttemptRef.current;
    creatingSessionRef.current = true;
    setIsCreatingSession(true);
    setSessionError(null);
    clearActiveSessionId();

    try {
      const session = await createInterviewSession({
        question: prompt.question,
        category: prompt.category,
      });

      // Ignore stale response if user discarded or changed question meanwhile
      if (sessionAttemptRef.current !== attemptId) {
        return;
      }
      setActiveSessionId(session.id);
    } catch (err) {
      if (sessionAttemptRef.current !== attemptId) {
        return;
      }
      clearActiveSessionId();
      setSessionError(
        err?.message ||
          'Could not create a session in the database. Your recording is unaffected.'
      );
    } finally {
      if (sessionAttemptRef.current === attemptId) {
        creatingSessionRef.current = false;
        setIsCreatingSession(false);
      }
    }
  };

  const handleStartRecording = () => {
    if (!selectedPrompt || !recorder.isSupported || isActiveRecording) return;

    // Trigger MediaRecorder synchronously inside the user-click gesture
    recorder.startRecording();
    // Create PostgreSQL session concurrently without blocking mic capture
    startBackendSession(selectedPrompt);
  };

  const handleDiscardRecording = () => {
    sessionAttemptRef.current += 1;
    creatingSessionRef.current = false;
    setIsCreatingSession(false);
    setTranscriptionError(null);
    setSessionError(null);
    clearActiveSessionId();
    recorder.discardRecording();
  };

  const handleSelectPrompt = (promptId) => {
    if (isActiveRecording || isSubmitting) return;
    if (promptId === selectedPromptId) return;

    sessionAttemptRef.current += 1;
    creatingSessionRef.current = false;
    setIsCreatingSession(false);
    clearActiveSessionId();
    setSessionError(null);

    if (recorder.status === 'stopped') {
      recorder.discardRecording();
    }
    setTranscriptionError(null);
    setSelectedPromptId(promptId);
  };

  const handleAnalyse = async () => {
    if (!selectedPrompt || !recorder.audioBlob || isSubmitting) return;

    setIsSubmitting(true);
    setTranscriptionError(null);
    setSubmitStage('Transcribing your answer…');

    let transcription;
    try {
      transcription = await transcribeAudioRecording({
        audioBlob: recorder.audioBlob,
        mimeType: recorder.mimeType,
        sessionId: activeSessionId,
        languageCode: practiceLanguage,
      });
    } catch (err) {
      setTranscriptionError(
        err?.message || 'Could not transcribe your recording. Please retry.'
      );
      setIsSubmitting(false);
      setSubmitStage('');
      return;
    }

    // Navigate immediately once Saaras finishes so the user sees their live
    // transcript right away while ReportPage runs Sarvam 105B asynchronously.
    const emptyTranscriptError =
      !transcription.transcript || transcription.transcript.trim().length === 0
        ? 'No spoken words were detected in the transcript to analyse.'
        : null;

    saveSubmission({
      prompt: selectedPrompt,
      audioBlob: recorder.audioBlob,
      durationSeconds: recorder.durationSeconds,
      mimeType: recorder.mimeType,
      transcription,
      analysis: null,
      analysisError: emptyTranscriptError,
      sessionId: activeSessionId,
    });
    setIsSubmitting(false);
    setSubmitStage('');
    navigate(activeSessionId ? `/report/${activeSessionId}` : '/report');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Practice Studio"
        title="Record"
        description="Select an interview question, record your spoken answer in the browser, review playback, and generate an AI feedback report."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Practice language"
              value={practiceLanguage}
              onChange={(e) => setPracticeLanguage(e.target.value)}
              disabled={isActiveRecording || isSubmitting}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
            >
              <option value="auto">Auto-detect language</option>
              {ALL_LANGUAGES.filter((l) => l.stt).map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
            <StatusBadge tone={statusMeta.tone}>{statusMeta.label}</StatusBadge>
          </div>
        }
      />

      {/* Unsupported Browser Warning */}
      {!recorder.isSupported && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 text-sm text-warning"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
          <div>
            <p className="font-semibold">
              Browser audio recording is not supported
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              This browser does not expose the MediaRecorder API or microphone
              access. Please use a modern version of Chrome, Edge, Firefox, or
              Safari over HTTPS or localhost.
            </p>
          </div>
        </div>
      )}

      {/* Microphone / Recording Error Banner */}
      {recorder.status === 'error' && recorder.error && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 sm:flex-row sm:items-center"
        >
          <div className="flex min-w-0 items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              strokeWidth={2}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {recorder.error.title}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                {recorder.error.detail}
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={recorder.discardRecording}
            className="shrink-0 self-start sm:self-center"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Selected Question & Recorder Studio */}
      <Card padding="lg" className="space-y-6">
        {selectedPrompt ? (
          <>
            {/* Selected Question Header */}
            <div className="space-y-3 border-b border-border pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="accent">
                    {selectedPrompt.category}
                  </StatusBadge>
                  <span className="text-xs text-ink-muted">
                    Focus: {selectedPrompt.focus}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                  <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Target {formatDuration(selectedPrompt.durationSeconds)}
                </span>
              </div>

              <h2 className="text-xl leading-snug font-semibold tracking-tight text-ink wrap-anywhere sm:text-[22px]">
                “{selectedPrompt.question}”
              </h2>

              <p className="text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                Tip: {selectedPrompt.tip}
              </p>
            </div>

            {/* Recording Status & Timer */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full',
                      recorder.status === 'recording' &&
                        'animate-pulse bg-warning',
                      recorder.status === 'paused' && 'bg-ink-muted',
                      recorder.status === 'stopped' && 'bg-success',
                      recorder.status === 'requesting' &&
                        'animate-pulse bg-accent',
                      (recorder.status === 'idle' ||
                        recorder.status === 'error') &&
                        'bg-border-strong'
                    )}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-medium text-ink">
                    {recorder.status === 'idle' && 'Ready to record'}
                    {recorder.status === 'requesting' &&
                      'Waiting for microphone permission…'}
                    {recorder.status === 'recording' && 'Recording in progress'}
                    {recorder.status === 'paused' && 'Recording paused'}
                    {recorder.status === 'stopped' &&
                      'Recording complete — ready to review'}
                    {recorder.status === 'error' &&
                      'Recording could not be started'}
                  </span>
                </div>

                <div className="text-right tabular-nums">
                  <span className="text-2xl font-semibold tracking-tight text-ink">
                    {formatDuration(recorder.durationSeconds)}
                  </span>
                  <span className="ml-1.5 text-xs text-ink-muted">
                    / {formatDuration(targetDuration)}
                  </span>
                </div>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    recorder.status === 'stopped' ? 'bg-success' : 'bg-accent'
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Playback Section (shown after stopping) */}
            {recorder.status === 'stopped' && recorder.audioUrl && (
              <div className="rounded-xl border border-border bg-canvas p-4">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-ink-secondary">
                    Recorded audio preview
                  </span>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {formatDuration(recorder.durationSeconds)}
                  </span>
                </div>
                <audio
                  controls
                  src={recorder.audioUrl}
                  className="w-full"
                  preload="metadata"
                >
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}

            {/* Recording Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {(recorder.status === 'idle' ||
                  recorder.status === 'error') && (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handleStartRecording}
                    disabled={!recorder.isSupported}
                  >
                    <Mic className="h-4 w-4" strokeWidth={1.75} />
                    Start Recording
                  </Button>
                )}

                {recorder.status === 'requesting' && (
                  <Button variant="primary" size="lg" disabled>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={1.75}
                    />
                    Requesting Microphone…
                  </Button>
                )}

                {recorder.status === 'recording' && (
                  <>
                    {recorder.supportsPause && (
                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={recorder.pauseRecording}
                      >
                        <Pause className="h-4 w-4" strokeWidth={1.75} />
                        Pause
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={recorder.stopRecording}
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Stop
                    </Button>
                  </>
                )}

                {recorder.status === 'paused' && (
                  <>
                    {recorder.supportsPause && (
                      <Button
                        variant="secondary"
                        size="lg"
                        onClick={recorder.resumeRecording}
                      >
                        <Play className="h-4 w-4" strokeWidth={1.75} />
                        Resume
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={recorder.stopRecording}
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                      Stop
                    </Button>
                  </>
                )}

                {recorder.status === 'stopped' && (
                  <>
                    <Button
                      variant="secondary"
                      size="lg"
                      onClick={handleDiscardRecording}
                      disabled={isSubmitting}
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
                      Discard & Record Again
                    </Button>
                    <Button
                      variant="accent"
                      size="lg"
                      onClick={handleAnalyse}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            strokeWidth={1.75}
                          />
                          {submitStage || 'Transcribing your answer…'}
                        </>
                      ) : (
                        <>
                          {transcriptionError
                            ? 'Retry Transcription'
                            : 'Analyse My Answer'}
                          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                        </>
                      )}
                    </Button>
                  </>
                )}
              </div>

              {isActiveRecording && (
                <button
                  type="button"
                  onClick={handleDiscardRecording}
                  className="text-xs font-medium text-ink-muted transition-colors hover:text-ink"
                >
                  Cancel recording
                </button>
              )}
            </div>

            {/* Session Creation Error Banner (non-blocking; recording continues safely) */}
            {sessionError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    strokeWidth={2}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      Session could not be saved
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                      {sessionError}
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => startBackendSession(selectedPrompt)}
                  disabled={isCreatingSession}
                  className="shrink-0 self-start sm:self-center"
                >
                  {isCreatingSession ? 'Retrying…' : 'Retry Save'}
                </Button>
              </div>
            )}

            {/* Transcription Error Banner */}
            {transcriptionError && (
              <div
                role="alert"
                className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                    strokeWidth={2}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      Transcription failed
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                      {transcriptionError}
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAnalyse}
                  disabled={isSubmitting}
                  className="shrink-0 self-start sm:self-center"
                >
                  Retry
                </Button>
              </div>
            )}

            {/* Live Sarvam Pipeline Disclosure */}
            <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas/70 px-3.5 py-2.5 text-xs text-ink-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <p className="leading-relaxed">
                Clicking{' '}
                <span className="font-medium text-ink-secondary">
                  Analyse My Answer
                </span>{' '}
                sends your recording for live transcription via{' '}
                <span className="font-medium text-ink-secondary">
                  Sarvam Saaras v4
                </span>
                , followed by context-aware evaluation with{' '}
                <span className="font-medium text-ink-secondary">
                  Sarvam 105B
                </span>{' '}
                (linguistic evidence only). Feedback explanations can be
                translated with Mayura v1, and suggested answers can be played
                back with Bulbul v4 Flash.
              </p>
            </div>
          </>
        ) : (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-ink">No question selected</p>
            <p className="mt-1 text-xs text-ink-muted">
              Choose a prompt from the list below to begin recording.
            </p>
          </div>
        )}
      </Card>

      {/* Interview Question Bank */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Interview questions
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {isActiveRecording
                ? 'Stop your current recording to switch questions.'
                : 'Choose a category and select a prompt to practice.'}
            </p>
          </div>

          {/* Category Filter Pills */}
          <div
            role="tablist"
            aria-label="Question categories"
            className="flex flex-wrap gap-1.5"
          >
            {QUESTION_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(category)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-accent-border bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                  )}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {filteredPrompts.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredPrompts.map((prompt) => {
              const isSelected = prompt.id === selectedPromptId;
              return (
                <button
                  key={prompt.id}
                  type="button"
                  onClick={() => handleSelectPrompt(prompt.id)}
                  disabled={isActiveRecording || isSubmitting}
                  className={cn(
                    'group flex min-w-0 flex-col justify-between rounded-xl border p-4 text-left transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                    isSelected
                      ? 'border-accent bg-accent-soft/45'
                      : 'border-border bg-surface hover:border-border-strong',
                    (isActiveRecording || isSubmitting) &&
                      !isSelected &&
                      'cursor-not-allowed opacity-60'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone={isSelected ? 'accent' : 'neutral'}>
                        {prompt.category}
                      </StatusBadge>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs text-ink-muted tabular-nums">
                          <Clock className="h-3 w-3" strokeWidth={1.75} />
                          {formatDuration(prompt.durationSeconds)}
                        </span>
                        {isSelected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-white">
                            <Check className="h-3 w-3" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed font-medium text-ink wrap-anywhere">
                      {prompt.question}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-border/70 pt-2.5 text-xs text-ink-muted wrap-anywhere">
                    Focus: {prompt.focus}
                  </p>
                </button>
              );
            })}
          </div>
        ) : (
          <Card padding="md" className="text-center">
            <p className="text-sm text-ink-secondary">
              No questions found in this category.
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}
