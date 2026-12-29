import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Mic,
  Radio,
  ShieldCheck,
  Square,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { TestReportView } from '../components/test/TestReportView';
import { useVoiceActivityRecorder } from '../hooks/useVoiceActivityRecorder';
import { synthesizeSpeechAudio } from '../utils/audioApi';
import {
  completeTestAssessment,
  createTestAssessment,
  getTestAssessment,
  startTestAssessment,
  submitTestAnswerAudio,
} from '../utils/testApi';
import { formatDuration } from '../utils/formatters';
import { cn } from '../utils/cn';

const LANGUAGES = [
  { code: 'en-IN', label: 'English' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'kn-IN', label: 'Kannada' },
  { code: 'ml-IN', label: 'Malayalam' },
  { code: 'bn-IN', label: 'Bengali' },
  { code: 'gu-IN', label: 'Gujarati' },
  { code: 'mr-IN', label: 'Marathi' },
  { code: 'pa-IN', label: 'Punjabi' },
  { code: 'od-IN', label: 'Odia' },
];

const getLanguageName = (code) =>
  LANGUAGES.find((l) => l.code === code)?.label || 'English';

const PROFICIENCIES = ['Beginner', 'Intermediate', 'Advanced'];

const CATEGORIES = [
  'General Communication',
  'HR Interview',
  'Technical Interview',
  'Professional Communication',
  'Behavioural Interview',
];

const INTERVIEW_TYPES = [
  {
    type: 'Screening Interview',
    minutes: 20,
    description: 'Focused 20-minute initial screen covering background, clarity, and core role fit.',
  },
  {
    type: 'Standard Interview',
    minutes: 30,
    description: 'Balanced 30-minute structured interview with contextual follow-ups.',
  },
  {
    type: 'Technical Interview',
    minutes: 45,
    description: 'In-depth 45-minute assessment probing reasoning, architecture, and problem solving.',
  },
  {
    type: 'Comprehensive Interview',
    minutes: 60,
    description: 'Full 60-minute multi-angle communication and leadership evaluation.',
  },
];

const PERSONALITIES = [
  {
    name: 'Professional HR',
    description: 'Formal, structured, calm, and businesslike.',
  },
  {
    name: 'Friendly Interviewer',
    description: 'Warm, conversational, yet focused and professional.',
  },
  {
    name: 'Strict Interviewer',
    description: 'Direct, challenging, concise, and probing for specifics.',
  },
];

const STATE_META = {
  speaking: { label: 'Interviewer speaking', tone: 'cyan', icon: Volume2 },
  listening: { label: 'Listening to candidate', tone: 'success', icon: Mic },
  processing: { label: 'Processing response', tone: 'accent', icon: Loader2 },
  preparing: { label: 'Preparing next question', tone: 'accent', icon: Loader2 },
  completing: { label: 'Finalizing evaluation report', tone: 'accent', icon: Loader2 },
  error: { label: 'Connection issue', tone: 'warning', icon: WifiOff },
};

export function TestPage() {
  const { assessmentId: routeId } = useParams();
  const navigate = useNavigate();
  const vad = useVoiceActivityRecorder();

  // Configuration state
  const [language, setLanguage] = useState('en-IN');
  const [proficiency, setProficiency] = useState('Intermediate');
  const [category, setCategory] = useState('General Communication');
  const [interviewType, setInterviewType] = useState('Screening Interview');
  const [personality, setPersonality] = useState('Professional HR');

  // Active assessment state
  const [stage, setStage] = useState(routeId ? 'loading' : 'config'); // 'loading' | 'config' | 'live' | 'report'
  const [assessment, setAssessment] = useState(null);
  const [currentTurn, setCurrentTurn] = useState(null);
  const [spokenQuestion, setSpokenQuestion] = useState('');
  const [liveState, setLiveState] = useState('preparing');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [turnNumber, setTurnNumber] = useState(1);
  const [liveError, setLiveError] = useState(null);
  const [isStarting, setIsStarting] = useState(false);

  const ttsAudioRef = useRef(null);
  const ttsUrlRef = useRef(null);
  const timerExpiredRef = useRef(false);
  const elapsedRef = useRef(0);
  const assessmentRef = useRef(null);
  const currentTurnRef = useRef(null);

  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  useEffect(() => {
    assessmentRef.current = assessment;
  }, [assessment]);

  useEffect(() => {
    currentTurnRef.current = currentTurn;
  }, [currentTurn]);

  const stopTtsAudio = useCallback(() => {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause();
      ttsAudioRef.current.onended = null;
      ttsAudioRef.current = null;
    }
    if (ttsUrlRef.current) {
      URL.revokeObjectURL(ttsUrlRef.current);
      ttsUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTtsAudio();
      vad.stopListening();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load existing assessment by URL param (for Progress history or refresh)
  useEffect(() => {
    if (!routeId) {
      setStage('config');
      setAssessment(null);
      return;
    }
    let active = true;
    setStage('loading');
    getTestAssessment(routeId)
      .then((loaded) => {
        if (!active) return;
        setAssessment(loaded);
        if (loaded.status === 'COMPLETED') {
          setStage('report');
        } else {
          setElapsedSeconds(loaded.elapsedSeconds || 0);
          const pending =
            loaded.turns?.find((t) => !t.candidateTranscript) ||
            loaded.turns?.[loaded.turns.length - 1] ||
            null;
          setCurrentTurn(pending);
          setTurnNumber(pending?.turnIndex || 1);
          setSpokenQuestion(pending?.interviewerQuestion || '');
          setStage('live');
          setLiveState('listening');
        }
      })
      .catch((err) => {
        if (!active) return;
        setLiveError(err?.message || 'Could not load Test assessment.');
        setStage('config');
      });
    return () => {
      active = false;
    };
  }, [routeId]);

  // Countdown + elapsed timer while live
  useEffect(() => {
    if (stage !== 'live' || !assessment) return;
    const totalSec = assessment.durationMinutes * 60;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= totalSec) {
          timerExpiredRef.current = true;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, assessment]);

  const finishAndEvaluate = useCallback(async (id) => {
    setLiveState('completing');
    try {
      const done = await completeTestAssessment({
        assessmentId: id,
        elapsedSeconds: elapsedRef.current,
      });
      setAssessment(done);
      setStage('report');
    } catch (err) {
      setLiveState('error');
      setLiveError(err?.message || 'Could not finalize evaluation report.');
    }
  }, []);

  const beginListeningForTurn = useCallback(
    async (turnObj, assessObj) => {
      setLiveState('listening');
      setLiveError(null);
      const ok = await vad.startListening({
        autoStopEnabled: true,
        onAnswerCaptured: async ({
          audioBlob,
          mimeType,
          audioDurationSeconds,
          speechMetrics,
        }) => {
          if (!audioBlob || audioBlob.size === 0) {
            setLiveState('error');
            setLiveError('Empty recording detected. Click Resume Mic to answer.');
            return;
          }
          setLiveState('processing');
          try {
            const resp = await submitTestAnswerAudio({
              assessmentId: assessObj.id,
              audioBlob,
              mimeType,
              turnIndex: turnObj.turnIndex,
              elapsedSeconds: elapsedRef.current,
              audioDurationSeconds,
              speechMetrics,
              forceConclude: timerExpiredRef.current,
            });

            if (resp.action === 'CONCLUDE') {
              setSpokenQuestion(resp.closingStatement || resp.spokenPrompt);
              setLiveState('speaking');
              try {
                const wav = await synthesizeSpeechAudio({
                  text: resp.closingStatement || resp.spokenPrompt,
                  language: assessObj.language,
                });
                const url = URL.createObjectURL(wav);
                ttsUrlRef.current = url;
                const audio = new Audio(url);
                ttsAudioRef.current = audio;
                audio.onended = () => {
                  stopTtsAudio();
                  finishAndEvaluate(assessObj.id);
                };
                await audio.play();
              } catch {
                await finishAndEvaluate(assessObj.id);
              }
              return;
            }

            if (resp.nextTurn) {
              setCurrentTurn(resp.nextTurn);
              setTurnNumber(resp.nextTurn.turnIndex);
              const promptToSpeak = resp.spokenPrompt || resp.nextTurn.interviewerQuestion;
              setSpokenQuestion(promptToSpeak);
              setLiveState('speaking');

              try {
                const wav = await synthesizeSpeechAudio({
                  text: promptToSpeak,
                  language: assessObj.language,
                });
                const url = URL.createObjectURL(wav);
                ttsUrlRef.current = url;
                const audio = new Audio(url);
                ttsAudioRef.current = audio;
                audio.onended = () => {
                  stopTtsAudio();
                  beginListeningForTurn(resp.nextTurn, assessObj);
                };
                await audio.play();
              } catch {
                // If TTS playback fails/is blocked, still open mic smoothly
                beginListeningForTurn(resp.nextTurn, assessObj);
              }
            }
          } catch (err) {
            setLiveState('error');
            setLiveError(err?.message || 'Could not process your spoken response.');
          }
        },
      });
      if (!ok) {
        setLiveState('error');
      }
    },
    [vad, stopTtsAudio, finishAndEvaluate]
  );

  const handleStartTest = async () => {
    if (isStarting) return;
    setIsStarting(true);
    setLiveError(null);
    timerExpiredRef.current = false;

    const micOk = await vad.requestPermission();
    if (!micOk) {
      setIsStarting(false);
      return;
    }

    try {
      const created = await createTestAssessment({
        language,
        proficiency,
        category,
        interviewType,
        personality,
      });
      setAssessment(created);
      setElapsedSeconds(0);
      setStage('live');
      setLiveState('preparing');
      navigate(`/test/${created.id}`, { replace: true });

      const started = await startTestAssessment(created.id);
      const firstTurn = started.turn;
      const firstPrompt = started.spokenPrompt || firstTurn.interviewerQuestion;
      setCurrentTurn(firstTurn);
      setTurnNumber(firstTurn.turnIndex);
      setSpokenQuestion(firstPrompt);
      setLiveState('speaking');

      try {
        const wav = await synthesizeSpeechAudio({
          text: firstPrompt,
          language: created.language,
        });
        const url = URL.createObjectURL(wav);
        ttsUrlRef.current = url;
        const audio = new Audio(url);
        ttsAudioRef.current = audio;
        audio.onended = () => {
          stopTtsAudio();
          beginListeningForTurn(firstTurn, created);
        };
        await audio.play();
      } catch {
        await beginListeningForTurn(firstTurn, created);
      }
    } catch (err) {
      setLiveState('error');
      setLiveError(err?.message || 'Could not start the interview assessment.');
      setStage('config');
    } finally {
      setIsStarting(false);
    }
  };

  const handleInterruptAndSpeak = () => {
    stopTtsAudio();
    if (currentTurnRef.current && assessmentRef.current) {
      beginListeningForTurn(currentTurnRef.current, assessmentRef.current);
    }
  };

  const handleEndEarly = () => {
    stopTtsAudio();
    if (vad.isListening) {
      timerExpiredRef.current = true;
      vad.stopListening();
    } else if (assessmentRef.current) {
      finishAndEvaluate(assessmentRef.current.id);
    }
  };

  const selectedDurationMeta = INTERVIEW_TYPES.find((i) => i.type === interviewType);

  if (stage === 'loading') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  if (stage === 'report' && assessment) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Test Assessment Report"
          title="Live Interview Evaluation"
          description="Formal communication assessment based on your recorded interview conversation."
        />
        <TestReportView
          assessment={assessment}
          onStartNew={() => {
            setAssessment(null);
            navigate('/test');
            setStage('config');
          }}
        />
      </div>
    );
  }

  if (stage === 'live' && assessment) {
    const totalSec = assessment.durationMinutes * 60;
    const remainingSec = Math.max(0, totalSec - elapsedSeconds);
    const progressPct = Math.min(100, Math.round((elapsedSeconds / totalSec) * 100));
    const meta = STATE_META[liveState] || STATE_META.preparing;
    const StateIcon = meta.icon;

    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Live AI Assessment"
          title={`${assessment.category} · ${assessment.interviewType}`}
          description={`Conducted in ${getLanguageName(assessment.language)} (${assessment.proficiency}) · Style: ${assessment.personality}`}
          action={
            <div className="flex items-center gap-3">
              <div className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs tabular-nums">
                <span className="text-ink-muted">Remaining: </span>
                <strong className={remainingSec <= 60 ? 'text-warning' : 'text-ink'}>
                  {formatDuration(remainingSec)}
                </strong>
              </div>
              <StatusBadge tone={meta.tone} dot>
                {meta.label}
              </StatusBadge>
            </div>
          }
        />

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-ink-muted tabular-nums">
            <span>Turn {turnNumber} · Elapsed {formatDuration(elapsedSeconds)}</span>
            <span>{progressPct}% of {assessment.durationMinutes}m</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="bg-brand-gradient h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Distraction-free Live Interviewer Stage */}
        <Card padding="lg" className="space-y-6">
          <div className="flex flex-col items-center space-y-4 py-4 text-center">
            <div
              className={cn(
                'flex h-20 w-20 items-center justify-center rounded-full border transition-all duration-300',
                liveState === 'speaking'
                  ? 'border-cyan bg-cyan-soft text-cyan shadow-lg shadow-cyan/20'
                  : liveState === 'listening'
                    ? 'border-success bg-success-soft text-success shadow-lg shadow-success/20'
                    : 'border-accent-border bg-accent-soft text-accent'
              )}
            >
              <StateIcon
                className={cn(
                  'h-8 w-8',
                  (liveState === 'processing' ||
                    liveState === 'preparing' ||
                    liveState === 'completing') &&
                    'animate-spin'
                )}
                strokeWidth={1.75}
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-cyan uppercase">
                AI Interviewer ({assessment.personality})
              </p>
              <p className="max-w-2xl text-lg leading-relaxed font-medium text-ink sm:text-xl">
                {spokenQuestion || 'Preparing your interview question…'}
              </p>
            </div>
          </div>

          {/* Live Microphone Activity Meter */}
          {liveState === 'listening' && (
            <div className="mx-auto max-w-md space-y-2 rounded-xl border border-border bg-canvas p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <Radio className="h-3.5 w-3.5" />
                  {vad.speechDetected
                    ? 'Speech detected — will auto-submit after you finish'
                    : 'Microphone active — begin speaking naturally'}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-subtle">
                <div
                  className="h-full rounded-full bg-success transition-all duration-75"
                  style={{ width: `${Math.round(vad.audioLevel * 100)}%` }}
                />
              </div>
            </div>
          )}

          {(liveError || vad.error) && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-ink"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <span>{liveError || vad.error}</span>
            </div>
          )}

          {/* Live Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-border pt-5">
            {liveState === 'speaking' && (
              <Button variant="secondary" size="md" onClick={handleInterruptAndSpeak}>
                <Mic className="h-4 w-4" />
                Interrupt & Answer Now
              </Button>
            )}
            {liveState === 'listening' && (
              <Button variant="primary" size="md" onClick={vad.stopListening}>
                <Square className="h-3.5 w-3.5 fill-current" />
                Finish Answer
              </Button>
            )}
            {liveState === 'error' && currentTurn && (
              <Button
                variant="primary"
                size="md"
                onClick={() => beginListeningForTurn(currentTurn, assessment)}
              >
                <Mic className="h-4 w-4" />
                Resume Mic
              </Button>
            )}
            <Button
              variant="ghost"
              size="md"
              onClick={handleEndEarly}
              disabled={liveState === 'completing'}
            >
              Conclude & Evaluate
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Configuration & Preparation Screen
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Formal Assessment"
        title="ConvoLift Test"
        description="Simulate a realistic, AI-led live interview under timed conditions. No hints or scores are shown until completion."
        action={<StatusBadge tone="cyan">Live AI Interviewer</StatusBadge>}
      />

      {(liveError || vad.error) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning-soft p-4 text-xs text-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>{liveError || vad.error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* Core Settings */}
          <Card padding="lg" className="space-y-5">
            <h2 className="text-base font-semibold text-ink">1. Interview Settings</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="test-lang" className="block text-xs font-medium text-ink">
                  Language
                </label>
                <select
                  id="test-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="test-proficiency" className="block text-xs font-medium text-ink">
                  Proficiency Level
                </label>
                <select
                  id="test-proficiency"
                  value={proficiency}
                  onChange={(e) => setProficiency(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {PROFICIENCIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="test-category" className="block text-xs font-medium text-ink">
                  Assessment Category
                </label>
                <select
                  id="test-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          {/* Duration Options */}
          <Card padding="lg" className="space-y-4">
            <h2 className="text-base font-semibold text-ink">2. Interview Duration</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {INTERVIEW_TYPES.map((item) => {
                const active = interviewType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setInterviewType(item.type)}
                    className={cn(
                      'rounded-xl border p-4 text-left transition-all duration-150',
                      active
                        ? 'border-accent bg-accent-soft/60'
                        : 'border-border bg-canvas hover:border-border-strong'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{item.type}</span>
                      <StatusBadge tone={active ? 'accent' : 'neutral'}>
                        {item.minutes} min
                      </StatusBadge>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                      {item.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Interviewer Personality */}
          <Card padding="lg" className="space-y-4">
            <h2 className="text-base font-semibold text-ink">3. Interviewer Personality</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {PERSONALITIES.map((p) => {
                const active = personality === p.name;
                return (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => setPersonality(p.name)}
                    className={cn(
                      'rounded-xl border p-3.5 text-left transition-all duration-150',
                      active
                        ? 'border-accent bg-accent-soft/60'
                        : 'border-border bg-canvas hover:border-border-strong'
                    )}
                  >
                    <p className="text-sm font-semibold text-ink">{p.name}</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                      {p.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Summary & Preparation Panel */}
        <div className="space-y-6 lg:col-span-4">
          <Card padding="lg" className="space-y-5">
            <h2 className="text-base font-semibold text-ink">Assessment Summary</h2>
            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-ink-muted">Language</dt>
                <dd className="font-medium text-ink">
                  {getLanguageName(language)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-ink-muted">Proficiency</dt>
                <dd className="font-medium text-ink">{proficiency}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-ink-muted">Category</dt>
                <dd className="font-medium text-ink">{category}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-border/60 pb-2">
                <dt className="text-ink-muted">Duration</dt>
                <dd className="font-medium text-ink">
                  {interviewType} ({selectedDurationMeta?.minutes}m)
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">Interviewer</dt>
                <dd className="font-medium text-ink">{personality}</dd>
              </div>
            </dl>

            <div className="space-y-2 rounded-lg border border-border bg-canvas p-3.5 text-xs text-ink-secondary">
              <p className="font-semibold text-ink">Before you begin:</p>
              <ul className="space-y-1.5">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" />
                  <span>An AI interviewer will ask dynamic follow-up questions.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" />
                  <span>Your microphone activates automatically after each question.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" />
                  <span>Speak naturally; short pauses are handled automatically.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" />
                  <span>Full evaluation and scores appear only after completion.</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={vad.requestPermission}
              >
                <ShieldCheck className="h-4 w-4 text-success" />
                {vad.micPermission === 'granted'
                  ? 'Microphone Ready'
                  : 'Check Microphone Access'}
              </Button>

              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={handleStartTest}
                disabled={isStarting || !vad.supported}
              >
                {isStarting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting Interview…
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4" />
                    Start Live Test
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
