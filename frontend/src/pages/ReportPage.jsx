import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Languages,
  Loader2,
  Mic,
  TrendingUp,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { ReportSummary } from '../components/report/ReportSummary';
import { TranscriptSection } from '../components/report/TranscriptSection';
import { RefineTranscriptSection } from '../components/report/RefineTranscriptSection';
import { AnswerIntelligenceSection } from '../components/report/AnswerIntelligenceSection';
import { VoicePersonalizationSection } from '../components/voice/VoicePersonalizationSection';
import { GrammarSection } from '../components/report/GrammarSection';
import { VocabularySection } from '../components/report/VocabularySection';
import { FillerWordsSection } from '../components/report/FillerWordsSection';
import { SuggestionsSection } from '../components/report/SuggestionsSection';
import { ListenButton } from '../components/report/ListenButton';
import { useSession } from '../context/SessionContext';
import {
  analyzeInterviewAnswer,
  translateFeedbackBatch,
} from '../utils/audioApi';
import {
  FORMAL_LANGUAGES,
  translateFormalBatch,
} from '../utils/formalTranslateApi';
import { cn } from '../utils/cn';

const FEEDBACK_LANGUAGES = [
  { code: 'en-IN', label: 'English' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
];

const RELEVANCE_META = {
  RELEVANT: { label: 'Relevant', tone: 'success' },
  PARTIALLY_RELEVANT: { label: 'Partially Relevant', tone: 'accent' },
  IRRELEVANT: { label: 'Irrelevant Answer', tone: 'warning' },
  INSUFFICIENT_INFORMATION: {
    label: 'Insufficient Information',
    tone: 'warning',
  },
};

export function ReportPage() {
  const { sessionId: routeSessionId } = useParams();
  const {
    latestSubmission,
    selectedHistoryItem,
    activeSessionId,
    loadReportBySessionId,
    updateLatestAnalysis,
  } = useSession();

  const [translationProvider, setTranslationProvider] = useState('mayura');
  const [targetLanguage, setTargetLanguage] = useState('en-IN');
  const [translationCache, setTranslationCache] = useState({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState(null);
  const [isRetryingAnalysis, setIsRetryingAnalysis] = useState(false);
  const [isLoadingPersisted, setIsLoadingPersisted] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const translatingRef = useRef(false);
  const autoAnalysisStartedRef = useRef(null);
  const hydratedSessionRef = useRef(null);

  const requestedSessionId = routeSessionId || activeSessionId || null;

  const isViewingHistory = Boolean(selectedHistoryItem?.report);
  const matchesLatest =
    Boolean(latestSubmission) &&
    (!requestedSessionId || latestSubmission.sessionId === requestedSessionId);
  const matchesSelected =
    Boolean(selectedHistoryItem?.report) &&
    (!requestedSessionId || selectedHistoryItem.sessionId === requestedSessionId);

  const report = matchesSelected
    ? selectedHistoryItem.report
    : matchesLatest
      ? latestSubmission.report
      : null;

  const isLatestSessionReport =
    Boolean(latestSubmission) &&
    matchesLatest &&
    (!isViewingHistory || selectedHistoryItem.id === latestSubmission.id);
  const sessionAudio = isLatestSessionReport ? latestSubmission : null;

  // Hydrate persisted report from Neon PostgreSQL after browser refresh or history click
  useEffect(() => {
    if (!requestedSessionId || report) return;
    if (hydratedSessionRef.current === requestedSessionId) return;

    hydratedSessionRef.current = requestedSessionId;
    setIsLoadingPersisted(true);
    setLoadError(null);

    loadReportBySessionId(requestedSessionId)
      .catch((err) => {
        if (err?.status === 404) {
          setLoadError('No saved report was found for this session.');
        } else {
          setLoadError(
            err?.message || 'Could not load the saved report from the server.'
          );
        }
      })
      .finally(() => {
        setIsLoadingPersisted(false);
      });
  }, [requestedSessionId, report, loadReportBySessionId]);

  // Progressively kick off Sarvam 105B analysis after landing from /record
  // so the user sees their live transcript immediately (~65% faster first paint).
  useEffect(() => {
    const submissionId = latestSubmission?.id;
    const transcript = report?.liveTranscription?.transcript;
    const shouldAutoAnalyze =
      isLatestSessionReport &&
      Boolean(submissionId) &&
      Boolean(transcript?.trim()) &&
      !report?.liveAnalysis &&
      !report?.analysisError &&
      !isRetryingAnalysis &&
      autoAnalysisStartedRef.current !== submissionId;

    if (!shouldAutoAnalyze) return;

    autoAnalysisStartedRef.current = submissionId;
    setIsRetryingAnalysis(true);

    analyzeInterviewAnswer({
      sessionId: latestSubmission?.sessionId || null,
      category: report.category,
      question: report.question,
      transcript,
      sourceLanguage: report?.liveTranscription?.languageCode || null,
      englishTranslation: report?.liveTranscription?.englishTranslation || null,
    })
      .then((result) => {
        updateLatestAnalysis(result, null);
      })
      .catch((err) => {
        updateLatestAnalysis(
          null,
          err?.message || 'Could not analyse your answer with Sarvam 105B.'
        );
      })
      .finally(() => {
        setIsRetryingAnalysis(false);
      });
  }, [
    isLatestSessionReport,
    isRetryingAnalysis,
    latestSubmission?.id,
    report?.analysisError,
    report?.category,
    report?.liveAnalysis,
    report?.liveTranscription?.transcript,
    report?.question,
    updateLatestAnalysis,
  ]);

  const liveAnalysis = report?.liveAnalysis?.analysis ?? null;
  const relevance = liveAnalysis?.relevance ?? null;
  const relevanceStatus = relevance?.status ?? null;
  const isNonScorable =
    relevanceStatus === 'IRRELEVANT' ||
    relevanceStatus === 'INSUFFICIENT_INFORMATION';
  const isScorable = Boolean(liveAnalysis) && !isNonScorable;
  const relevanceMeta = relevanceStatus
    ? RELEVANCE_META[relevanceStatus]
    : null;

  const mappedGrammarIssues = useMemo(() => {
    if (!isScorable) return [];
    return (liveAnalysis?.grammarCorrections ?? []).map((item, idx) => ({
      id: `live-grammar-${idx}`,
      original: item.original,
      corrected: item.corrected,
      explanation: item.explanation,
    }));
  }, [isScorable, liveAnalysis?.grammarCorrections]);

  const mappedVocabularyItems = useMemo(() => {
    if (!isScorable) return [];
    return (liveAnalysis?.vocabularySuggestions ?? []).map((item, idx) => ({
      id: `live-vocab-${idx}`,
      original: item.original,
      suggestion: item.suggestion,
      explanation: item.reason,
    }));
  }, [isScorable, liveAnalysis?.vocabularySuggestions]);

  const mappedSuggestions = useMemo(() => {
    if (!liveAnalysis) return [];
    return (liveAnalysis.recommendations ?? []).map((detail, idx) => ({
      id: `live-rec-${idx}`,
      title: `Recommendation ${idx + 1}`,
      detail,
    }));
  }, [liveAnalysis]);

  const summaryReport = useMemo(() => {
    if (!report) return null;
    if (!liveAnalysis) return report;
    return {
      ...report,
      overallScore: isNonScorable ? null : liveAnalysis.overallScore,
      scoreLabel: isNonScorable
        ? 'Not Scored'
        : 'Indicative Score · Sarvam 105B',
      summary: isNonScorable
        ? liveAnalysis.message || relevance?.reason
        : liveAnalysis.strengths?.[0] ||
          relevance?.reason ||
          'Live interview feedback generated from your Saaras v4 transcript.',
    };
  }, [isNonScorable, liveAnalysis, relevance?.reason, report]);

  const cacheKeyFor = (provider, lang) => `${provider}::${lang}`;

  const activeTranslations = useMemo(() => {
    if (targetLanguage === 'en-IN') return {};
    return translationCache[cacheKeyFor(translationProvider, targetLanguage)] || {};
  }, [targetLanguage, translationCache, translationProvider]);

  const handleLanguageChange = async (
    nextLang,
    nextProvider = translationProvider
  ) => {
    if (translatingRef.current) return;
    if (nextLang === targetLanguage && nextProvider === translationProvider) {
      return;
    }

    setTranslationProvider(nextProvider);
    setTargetLanguage(nextLang);
    setTranslationError(null);

    if (nextLang === 'en-IN' || !liveAnalysis) return;

    const uniqueTexts = Array.from(
      new Set(
        [
          relevance?.reason,
          liveAnalysis.message,
          ...mappedGrammarIssues.map((i) => i.explanation),
          ...mappedVocabularyItems.map((i) => i.explanation),
          ...mappedSuggestions.map((i) => i.detail),
        ].filter((t) => typeof t === 'string' && t.trim().length > 0)
      )
    );

    const key = cacheKeyFor(nextProvider, nextLang);
    const existing = translationCache[key] || {};
    const missing = uniqueTexts.filter((text) => !existing[text]);
    if (missing.length === 0) return;

    translatingRef.current = true;
    setIsTranslating(true);

    try {
      const translatedMap =
        nextProvider === 'formal'
          ? await translateFormalBatch({
              texts: missing,
              targetLanguage: nextLang,
              reportId: report?.id || null,
            })
          : await translateFeedbackBatch({
              texts: missing,
              targetLanguage: nextLang,
              reportId: report?.id || null,
            });

      setTranslationCache((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          ...translatedMap,
        },
      }));
    } catch (err) {
      setTranslationError(
        err?.message ||
          'Could not translate feedback right now. Showing English explanations.'
      );
    } finally {
      translatingRef.current = false;
      setIsTranslating(false);
    }
  };

  const handleRetryAnalysis = async () => {
    if (
      isRetryingAnalysis ||
      !isLatestSessionReport ||
      !report?.liveTranscription?.transcript
    ) {
      return;
    }

    setIsRetryingAnalysis(true);
    try {
      const result = await analyzeInterviewAnswer({
        sessionId: latestSubmission?.sessionId || null,
        category: report.category,
        question: report.question,
        transcript: report.liveTranscription.transcript,
        sourceLanguage: report.liveTranscription?.languageCode || null,
        englishTranslation: report.liveTranscription?.englishTranslation || null,
      });
      updateLatestAnalysis(result, null);
    } catch (err) {
      updateLatestAnalysis(
        null,
        err?.message || 'Could not analyse your answer with Sarvam 105B.'
      );
    } finally {
      setIsRetryingAnalysis(false);
    }
  };

  if (isLoadingPersisted) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Speaking Report Card"
          title="Report"
          description="Loading your saved report from the database…"
          action={<StatusBadge tone="accent">Loading…</StatusBadge>}
        />
        <Card padding="lg" className="flex items-center justify-center gap-2.5 py-14 text-sm text-ink-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-accent" strokeWidth={2} />
          <span>Retrieving persisted report…</span>
        </Card>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Speaking Report Card"
          title="Report"
          description="No report data is currently available to display."
          action={<StatusBadge tone="warning">Missing Data</StatusBadge>}
        />
        <Card padding="lg" className="text-center">
          <div className="mx-auto flex max-w-md flex-col items-center py-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-warning/20 bg-warning-soft text-warning">
              <AlertCircle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h2 className="mt-4 text-base font-semibold text-ink">
              {loadError ? 'Report could not be loaded' : 'No report yet'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              {loadError ||
                'Record an interview answer to generate a live transcript (Saaras v4) and context-aware feedback report (Sarvam 105B).'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/record">
                <Button variant="primary" size="md">
                  <Mic className="h-4 w-4" strokeWidth={1.75} />
                  Go to Record
                </Button>
              </Link>
              <Link to="/progress">
                <Button variant="secondary" size="md">
                  View Progress
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  const badgeText = isNonScorable
    ? relevanceMeta.label
    : liveAnalysis
      ? 'Live AI Report · Sarvam'
      : report.liveTranscription
        ? 'Live Transcript · Analysis Pending'
        : 'Report';

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Speaking Report Card"
        title="Report"
        description={
          isNonScorable
            ? 'Your response could not be reliably scored against the selected interview question.'
            : liveAnalysis
              ? 'Context-aware evaluation (Sarvam 105B) from your live Saaras v4 transcript, with Mayura translation and Bulbul speech playback.'
              : isViewingHistory
                ? `Viewing past report: ${report.sessionTitle}.`
                : 'Your recorded answer and analysis status.'
        }
        action={
          <StatusBadge
            tone={
              isNonScorable ? 'warning' : liveAnalysis ? 'success' : 'accent'
            }
          >
            {badgeText}
          </StatusBadge>
        }
      />

      {/* 1. Overall Summary */}
      <ReportSummary report={summaryReport} sessionAudio={sessionAudio} />

      {/* 2. Transcript */}
      <TranscriptSection
        transcript={report.transcript}
        liveTranscription={report.liveTranscription}
      />

      {/* Optional Sarvam Dictate Refinement (never replaces Saaras transcript for evaluation) */}
      {report.liveTranscription && (
        <RefineTranscriptSection
          sessionId={requestedSessionId}
          originalSaarasTranscript={report.liveTranscription.transcript}
          languageCode={report.liveTranscription.languageCode}
          sessionAudioBlob={sessionAudio?.audioBlob || null}
        />
      )}

      {/* Optional Sarvam Prism Answer Intelligence (probabilistic signal separate from Sarvam 105B) */}
      {report.liveTranscription?.transcript?.trim() && (
        <AnswerIntelligenceSection
          sessionId={requestedSessionId}
          category={report.category}
          question={report.question}
          transcript={report.liveTranscription.transcript}
        />
      )}

      {/* Progressive Analysis Loading Banner (shows while Sarvam 105B runs after Saaras) */}
      {report.liveTranscription && !liveAnalysis && isRetryingAnalysis && (
        <Card padding="md" className="flex items-center gap-3 border-accent-border bg-accent-soft/40">
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-accent"
            strokeWidth={2}
          />
          <div>
            <p className="text-sm font-medium text-ink">
              Analysing your answer with Sarvam 105B…
            </p>
            <p className="text-xs text-ink-secondary">
              Your live transcript above is ready to read while feedback is
              generated.
            </p>
          </div>
        </Card>
      )}

      {/* Analysis Failed Banner (preserves live transcript) */}
      {report.liveTranscription &&
        !liveAnalysis &&
        !isRetryingAnalysis &&
        report.analysisError && (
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
                Sarvam 105B analysis unavailable
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                {report.analysisError} Your live transcript above is preserved.
              </p>
            </div>
          </div>
          {isLatestSessionReport && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRetryAnalysis}
              disabled={isRetryingAnalysis}
              className="shrink-0 self-start sm:self-center"
            >
              {isRetryingAnalysis ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analysing…
                </>
              ) : (
                'Retry Analysis'
              )}
            </Button>
          )}
        </div>
      )}

      {/* Context & Relevance Card (all live evaluations) */}
      {liveAnalysis && relevance && (
        <section className="space-y-4">
          {/* Explanation Language Bar (Mayura v1 Conversational + Sarvam Translate v1 Formal) */}
          <Card padding="md" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                <Languages className="h-4 w-4 text-accent" strokeWidth={1.75} />
                <span className="font-medium text-ink">Explanation language:</span>
                {isTranslating && (
                  <span className="inline-flex items-center gap-1 text-accent">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Translating with{' '}
                    {translationProvider === 'formal'
                      ? 'Sarvam Translate v1'
                      : 'Mayura v1'}
                    …
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={() => {
                    const allowed = ['en-IN', 'te-IN', 'hi-IN'].includes(targetLanguage)
                      ? targetLanguage
                      : 'en-IN';
                    handleLanguageChange(allowed, 'mayura');
                  }}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    translationProvider === 'mayura'
                      ? 'border-accent-border bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle'
                  )}
                >
                  Mayura · Conversational
                </button>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={() => handleLanguageChange(targetLanguage, 'formal')}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    translationProvider === 'formal'
                      ? 'border-accent-border bg-accent-soft text-accent'
                      : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle'
                  )}
                >
                  Sarvam Translate · Formal (22)
                </button>
              </div>
            </div>

            {translationProvider === 'mayura' ? (
              <div className="flex flex-wrap gap-1.5">
                {FEEDBACK_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={isTranslating}
                    onClick={() => handleLanguageChange(lang.code, 'mayura')}
                    className={cn(
                      'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                      targetLanguage === lang.code
                        ? 'border-accent-border bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink',
                      isTranslating && 'cursor-not-allowed opacity-70'
                    )}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select formal translation language"
                  value={targetLanguage}
                  disabled={isTranslating}
                  onChange={(e) => handleLanguageChange(e.target.value, 'formal')}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                >
                  <option value="en-IN">English (Original)</option>
                  {FORMAL_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} ({lang.name})
                    </option>
                  ))}
                </select>
                <span className="text-[11px] text-ink-muted">
                  Uses <code className="text-[10px]">sarvam-translate:v1</code>{' '}
                  (formal mode, 22 scheduled Indian languages).
                </span>
              </div>
            )}
          </Card>

          {translationError && (
            <div
              role="alert"
              className="rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink-secondary wrap-anywhere"
            >
              {translationError}
            </div>
          )}

          {/* Relevance Classification Card */}
          <Card
            padding="md"
            className={cn(
              'space-y-4',
              isNonScorable && 'border-warning/30 bg-warning-soft/35'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={relevanceMeta?.tone || 'neutral'}>
                  {relevanceMeta?.label || relevance.status}
                </StatusBadge>
                <span className="text-xs text-ink-muted">
                  Category: {report.category}
                </span>
              </div>
              <span className="text-xs font-medium text-ink-secondary tabular-nums">
                Relevance score: {relevance.score}/100
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm leading-relaxed text-ink wrap-anywhere">
                {relevance.reason}
              </p>
              {targetLanguage !== 'en-IN' &&
                activeTranslations[relevance.reason] && (
                  <p className="rounded-md bg-accent-soft/45 px-2.5 py-1.5 text-xs leading-relaxed text-ink wrap-anywhere">
                    {activeTranslations[relevance.reason]}
                  </p>
                )}
            </div>

            {/* Non-scorable guidance message + Listen + Try Again */}
            {isNonScorable && liveAnalysis.message && (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-xs leading-relaxed text-ink-secondary wrap-anywhere">
                      {liveAnalysis.message}
                    </p>
                    {targetLanguage !== 'en-IN' &&
                      activeTranslations[liveAnalysis.message] && (
                        <p className="rounded-md bg-accent-soft/45 px-2.5 py-1.5 text-xs leading-relaxed text-ink wrap-anywhere">
                          {activeTranslations[liveAnalysis.message]}
                        </p>
                      )}
                  </div>
                  <ListenButton
                    text={liveAnalysis.message}
                    language="en-IN"
                  />
                </div>
                <div>
                  <Link to="/record">
                    <Button variant="primary" size="sm">
                      <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Try Again
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {/* Addressed vs Missing lists (shown for PARTIALLY_RELEVANT or when non-empty) */}
            {(relevanceStatus === 'PARTIALLY_RELEVANT' ||
              (isNonScorable && relevance.missing?.length > 0)) && (
              <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
                {relevance.addressed?.length > 0 && (
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[11px] font-medium tracking-wide text-success uppercase">
                      What you addressed
                    </p>
                    <ul className="space-y-1 text-xs text-ink-secondary">
                      {relevance.addressed.map((item, idx) => (
                        <li key={idx} className="wrap-anywhere">• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {relevance.missing?.length > 0 && (
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-[11px] font-medium tracking-wide text-warning uppercase">
                      What was missing
                    </p>
                    <ul className="space-y-1 text-xs text-ink-secondary">
                      {relevance.missing.map((item, idx) => (
                        <li key={idx} className="wrap-anywhere">• {item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Scorable-only evaluation cards */}
          {isScorable && (
            <>
              <Card padding="md" className="space-y-3">
                <h2 className="text-sm font-semibold text-ink">
                  Category scores
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {Object.entries(liveAnalysis.categoryScores || {}).map(
                    ([key, value]) => (
                      <div
                        key={key}
                        className="rounded-lg border border-border bg-canvas px-3 py-2.5 text-center"
                      >
                        <p className="text-[11px] font-medium tracking-wide text-ink-muted uppercase">
                          {key}
                        </p>
                        <p className="mt-1 text-xl font-semibold text-ink tabular-nums">
                          {value}
                        </p>
                      </div>
                    )
                  )}
                </div>
              </Card>

              {liveAnalysis.strengths?.length > 0 && (
                <Card padding="md" className="space-y-2.5">
                  <h2 className="text-sm font-semibold text-ink">Strengths</h2>
                  <ul className="space-y-2">
                    {liveAnalysis.strengths.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-ink-secondary"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          strokeWidth={2}
                        />
                        <span className="min-w-0 wrap-anywhere">{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {liveAnalysis.improvedAnswer && (
                <Card
                  padding="md"
                  className="space-y-3 border-success/20 bg-success-soft/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-ink">
                        Professionally improved answer
                      </h2>
                      <p className="text-xs text-ink-muted">
                        Suggested phrasing based on your own answer.
                      </p>
                    </div>
                    <ListenButton
                      text={liveAnalysis.improvedAnswer}
                      language="en-IN"
                    />
                  </div>
                  <p className="text-sm leading-relaxed text-ink wrap-anywhere">
                    {liveAnalysis.improvedAnswer}
                  </p>
                </Card>
              )}
            </>
          )}
        </section>
      )}

      {/* Grammar & Vocabulary only for scorable responses */}
      {isScorable && (
        <>
          <GrammarSection
            issues={mappedGrammarIssues}
            translations={activeTranslations}
            targetLanguage={targetLanguage}
            isLive
          />
          <VocabularySection
            items={mappedVocabularyItems}
            translations={activeTranslations}
            targetLanguage={targetLanguage}
            isLive
          />
        </>
      )}

      {/* Filler words extracted deterministically from verbatim Saaras transcript */}
      {(report.liveTranscription || report.fillerWords?.length > 0) && (
        <FillerWordsSection
          fillers={report.fillerWords}
          fillerAnalysis={report.fillerAnalysis}
        />
      )}

      {/* Recommendations / Guidance shown for both scorable and non-scorable live evaluations */}
      {liveAnalysis && mappedSuggestions.length > 0 && (
        <SuggestionsSection
          suggestions={mappedSuggestions}
          translations={activeTranslations}
          targetLanguage={targetLanguage}
          isLive
        />
      )}

      {/* Optional Voice Personalization (Sarvam Instant Voice Cloning Beta; Bulbul stays default) */}
      <VoicePersonalizationSection
        sampleText={liveAnalysis?.improvedAnswer || ''}
      />

      {/* Bottom Navigation Actions */}
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Link to="/record">
          <Button variant="secondary" size="lg" className="w-full sm:w-auto">
            <Mic className="h-4 w-4" strokeWidth={1.75} />
            Return to Record
          </Button>
        </Link>
        <Link to="/progress">
          <Button variant="primary" size="lg" className="w-full sm:w-auto">
            View Progress
            <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </Link>
      </div>
    </div>
  );
}
