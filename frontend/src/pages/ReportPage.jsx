import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { GrammarSection } from '../components/report/GrammarSection';
import { VocabularySection } from '../components/report/VocabularySection';
import { FillerWordsSection } from '../components/report/FillerWordsSection';
import { SuggestionsSection } from '../components/report/SuggestionsSection';
import { ListenButton } from '../components/report/ListenButton';
import { useSession } from '../context/SessionContext';
import {
  analyzeInterviewAnswer,
  translateFeedbackText,
} from '../utils/audioApi';
import { cn } from '../utils/cn';

const FEEDBACK_LANGUAGES = [
  { code: 'en-IN', label: 'English' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
];

export function ReportPage() {
  const { latestSubmission, selectedHistoryItem, updateLatestAnalysis } =
    useSession();

  const [targetLanguage, setTargetLanguage] = useState('en-IN');
  const [translationCache, setTranslationCache] = useState({});
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState(null);
  const [isRetryingAnalysis, setIsRetryingAnalysis] = useState(false);
  const translatingRef = useRef(false);

  const isViewingHistory = Boolean(selectedHistoryItem);
  const report = selectedHistoryItem?.report ?? latestSubmission?.report ?? null;

  const isLatestSessionReport =
    Boolean(latestSubmission) &&
    (!isViewingHistory || selectedHistoryItem.id === latestSubmission.id);
  const sessionAudio = isLatestSessionReport ? latestSubmission : null;

  const liveAnalysis = report?.liveAnalysis?.analysis ?? null;

  const mappedGrammarIssues = useMemo(() => {
    if (!liveAnalysis) return report?.grammarIssues ?? [];
    return (liveAnalysis.grammarCorrections ?? []).map((item, idx) => ({
      id: `live-grammar-${idx}`,
      original: item.original,
      corrected: item.corrected,
      explanation: item.explanation,
    }));
  }, [liveAnalysis, report?.grammarIssues]);

  const mappedVocabularyItems = useMemo(() => {
    if (!liveAnalysis) return report?.vocabularyImprovements ?? [];
    return (liveAnalysis.vocabularySuggestions ?? []).map((item, idx) => ({
      id: `live-vocab-${idx}`,
      original: item.original,
      suggestion: item.suggestion,
      explanation: item.reason,
    }));
  }, [liveAnalysis, report?.vocabularyImprovements]);

  const mappedSuggestions = useMemo(() => {
    if (!liveAnalysis) return report?.suggestions ?? [];
    return (liveAnalysis.recommendations ?? []).map((detail, idx) => ({
      id: `live-rec-${idx}`,
      title: `Recommendation ${idx + 1}`,
      detail,
    }));
  }, [liveAnalysis, report?.suggestions]);

  const summaryReport = useMemo(() => {
    if (!report) return null;
    if (!liveAnalysis) return report;
    return {
      ...report,
      overallScore: liveAnalysis.overallScore,
      scoreLabel: 'Indicative Score · Sarvam 105B',
      summary:
        liveAnalysis.strengths?.[0] ||
        'Live interview feedback generated from your Saaras v4 transcript.',
    };
  }, [liveAnalysis, report]);

  const activeTranslations = useMemo(() => {
    if (targetLanguage === 'en-IN') return {};
    return translationCache[targetLanguage] || {};
  }, [targetLanguage, translationCache]);

  const handleLanguageChange = async (nextLang) => {
    if (nextLang === targetLanguage || translatingRef.current) return;
    setTargetLanguage(nextLang);
    setTranslationError(null);

    if (nextLang === 'en-IN' || !liveAnalysis) return;

    const uniqueTexts = Array.from(
      new Set(
        [
          ...mappedGrammarIssues.map((i) => i.explanation),
          ...mappedVocabularyItems.map((i) => i.explanation),
          ...mappedSuggestions.map((i) => i.detail),
        ].filter((t) => typeof t === 'string' && t.trim().length > 0)
      )
    );

    const existing = translationCache[nextLang] || {};
    const missing = uniqueTexts.filter((text) => !existing[text]);
    if (missing.length === 0) return;

    translatingRef.current = true;
    setIsTranslating(true);

    try {
      const entries = await Promise.all(
        missing.map(async (text) => {
          const translated = await translateFeedbackText({
            text,
            targetLanguage: nextLang,
          });
          return [text, translated];
        })
      );

      setTranslationCache((prev) => ({
        ...prev,
        [nextLang]: {
          ...(prev[nextLang] || {}),
          ...Object.fromEntries(entries),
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
        question: report.question,
        transcript: report.liveTranscription.transcript,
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
              No report yet
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
              Record an interview answer to generate a live transcript (Saaras
              v4) and feedback report (Sarvam 105B).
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

  const badgeText = liveAnalysis
    ? 'Live AI Report · Sarvam'
    : report.liveTranscription
      ? 'Live Transcript · Analysis Pending'
      : isViewingHistory && !isLatestSessionReport
        ? 'Historical Mock Report'
        : latestSubmission
          ? 'Mock Report · Session Active'
          : 'Sample Mock Report';

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Speaking Report Card"
        title="Report"
        description={
          liveAnalysis
            ? 'Live transcript (Saaras v4) and interview analysis (Sarvam 105B), with optional Mayura translation and Bulbul speech playback.'
            : isViewingHistory
              ? `Viewing past report: ${report.sessionTitle}.`
              : 'Structured mock feedback showing how a completed interview answer is reviewed.'
        }
        action={
          <StatusBadge tone={liveAnalysis ? 'success' : 'accent'}>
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

      {/* Analysis Failed Banner (preserves live transcript) */}
      {report.liveTranscription && !liveAnalysis && report.analysisError && (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-xl border border-warning/25 bg-warning-soft p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              strokeWidth={2}
            />
            <div>
              <p className="text-sm font-semibold text-ink">
                Sarvam 105B analysis unavailable
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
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

      {/* Live Analysis Extras: Category Scores, Strengths, Improved Answer, Language Selector */}
      {liveAnalysis && (
        <section className="space-y-4">
          {/* Explanation Language Bar (Mayura v1) */}
          <Card padding="md" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              <Languages className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <span className="font-medium text-ink">Explanation language:</span>
              {isTranslating && (
                <span className="inline-flex items-center gap-1 text-accent">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Translating with Mayura…
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FEEDBACK_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  disabled={isTranslating}
                  onClick={() => handleLanguageChange(lang.code)}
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
          </Card>

          {translationError && (
            <div
              role="alert"
              className="rounded-lg border border-warning/25 bg-warning-soft px-3.5 py-2.5 text-xs text-ink-secondary"
            >
              {translationError}
            </div>
          )}

          {/* Category Scores */}
          <Card padding="md" className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">Category scores</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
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

          {/* Strengths */}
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
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Improved Answer + Bulbul v4 Flash Listen Button */}
          {liveAnalysis.improvedAnswer && (
            <Card padding="md" className="space-y-3 border-success/20 bg-success-soft/30">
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
              <p className="text-sm leading-relaxed text-ink">
                {liveAnalysis.improvedAnswer}
              </p>
            </Card>
          )}
        </section>
      )}

      {/* 3. Grammar and Sentence Construction */}
      <GrammarSection
        issues={mappedGrammarIssues}
        translations={activeTranslations}
        targetLanguage={targetLanguage}
        isLive={Boolean(liveAnalysis)}
      />

      {/* 4. Vocabulary Improvements */}
      <VocabularySection
        items={mappedVocabularyItems}
        translations={activeTranslations}
        targetLanguage={targetLanguage}
        isLive={Boolean(liveAnalysis)}
      />

      {/* 5. Filler Words (placeholder only for mock/historical reports) */}
      {!liveAnalysis && <FillerWordsSection fillers={report.fillerWords} />}

      {/* 6. Improvement Suggestions */}
      <SuggestionsSection
        suggestions={mappedSuggestions}
        translations={activeTranslations}
        targetLanguage={targetLanguage}
        isLive={Boolean(liveAnalysis)}
      />

      {/* 7. Bottom Navigation Actions */}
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
