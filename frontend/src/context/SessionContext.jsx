import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { countObservedIssues } from '../utils/progressCalculations';

const SessionContext = createContext(null);

function buildLiveReport({
  prompt,
  durationSeconds,
  transcription,
  analysis,
  analysisError,
}) {
  const ai = analysis?.analysis ?? null;
  const relevanceStatus = ai?.relevance?.status ?? null;
  const isNonScorable =
    relevanceStatus === 'IRRELEVANT' ||
    relevanceStatus === 'INSUFFICIENT_INFORMATION';
  return {
    sessionTitle: `${prompt.category} Practice Answer`,
    question: prompt.question,
    category: prompt.category,
    recordedAt: new Date().toISOString(),
    durationSeconds: Math.max(1, durationSeconds || 0),
    overallScore: isNonScorable ? null : (ai?.overallScore ?? null),
    scoreLabel: isNonScorable
      ? 'Not Scored'
      : ai
        ? 'Indicative Score · Sarvam 105B'
        : 'Score Pending',
    summary:
      (isNonScorable ? ai?.message : ai?.strengths?.[0]) ||
      ai?.relevance?.reason ||
      'Live transcript captured. Run Sarvam 105B analysis to view detailed feedback.',
    transcript: [],
    grammarIssues: (ai?.grammarCorrections ?? []).map((item, idx) => ({
      id: `grammar-${idx}`,
      original: item.original,
      corrected: item.corrected,
      explanation: item.explanation,
    })),
    vocabularyImprovements: (ai?.vocabularySuggestions ?? []).map((item, idx) => ({
      id: `vocab-${idx}`,
      original: item.original,
      suggestion: item.suggestion,
      explanation: item.reason,
    })),
    fillerWords: [],
    suggestions: (ai?.recommendations ?? []).map((detail, idx) => ({
      id: `rec-${idx}`,
      title: `Recommendation ${idx + 1}`,
      detail,
    })),
    liveTranscription: transcription,
    liveAnalysis: analysis,
    analysisError,
  };
}

/**
 * Holds real session-scoped recording audio, live Sarvam reports,
 * the currently selected report, and the session Progress history.
 * No mock data is seeded.
 */
export function SessionProvider({ children }) {
  const [sessionHistory, setSessionHistory] = useState([]);
  const [latestSubmission, setLatestSubmission] = useState(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const activeUrlRef = useRef(null);

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  const saveSubmission = useCallback(
    ({
      prompt,
      audioBlob,
      durationSeconds,
      mimeType,
      transcription = null,
      analysis = null,
      analysisError = null,
    }) => {
      revokeActiveUrl();

      const sessionAudioUrl = URL.createObjectURL(audioBlob);
      activeUrlRef.current = sessionAudioUrl;

      const report = buildLiveReport({
        prompt,
        durationSeconds,
        transcription,
        analysis,
        analysisError,
      });
      const submissionId = `sub-${Date.now()}`;

      const newSubmission = {
        id: submissionId,
        prompt,
        audioBlob,
        audioUrl: sessionAudioUrl,
        mimeType,
        durationSeconds,
        submittedAt: report.recordedAt,
        report,
      };

      const historyEntry = {
        id: submissionId,
        title: report.sessionTitle,
        category: prompt.category,
        question: prompt.question,
        date: report.recordedAt,
        durationSeconds: report.durationSeconds,
        status: analysis
          ? analysis.analysis?.relevance?.status === 'IRRELEVANT' ||
            analysis.analysis?.relevance?.status === 'INSUFFICIENT_INFORMATION'
            ? 'needs_retry'
            : 'completed'
          : 'pending_analysis',
        estimatedScore: analysis?.analysis?.overallScore ?? null,
        observed: countObservedIssues(report),
        isSessionRecording: true,
        report,
      };

      setSelectedHistoryItem(null);
      setLatestSubmission(newSubmission);
      setSessionHistory((prev) => [...prev, historyEntry]);
    },
    [revokeActiveUrl]
  );

  const updateLatestAnalysis = useCallback((analysis, analysisError = null) => {
    setLatestSubmission((prev) => {
      if (!prev) return prev;
      const ai = analysis?.analysis ?? null;
      const updatedReport = {
        ...prev.report,
        overallScore: ai?.overallScore ?? prev.report.overallScore,
        scoreLabel: ai ? 'Indicative Score · Sarvam 105B' : prev.report.scoreLabel,
        summary: ai?.strengths?.[0] || prev.report.summary,
        grammarIssues: ai
          ? (ai.grammarCorrections ?? []).map((item, idx) => ({
              id: `grammar-${idx}`,
              original: item.original,
              corrected: item.corrected,
              explanation: item.explanation,
            }))
          : prev.report.grammarIssues,
        vocabularyImprovements: ai
          ? (ai.vocabularySuggestions ?? []).map((item, idx) => ({
              id: `vocab-${idx}`,
              original: item.original,
              suggestion: item.suggestion,
              explanation: item.reason,
            }))
          : prev.report.vocabularyImprovements,
        suggestions: ai
          ? (ai.recommendations ?? []).map((detail, idx) => ({
              id: `rec-${idx}`,
              title: `Recommendation ${idx + 1}`,
              detail,
            }))
          : prev.report.suggestions,
        liveAnalysis: analysis ?? prev.report.liveAnalysis,
        analysisError,
      };
      return { ...prev, report: updatedReport };
    });

    setSessionHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const lastIdx = next.length - 1;
      const target = next[lastIdx];
      if (!target?.isSessionRecording) return prev;
      const ai = analysis?.analysis ?? null;
      const updatedReport = {
        ...target.report,
        overallScore: ai?.overallScore ?? target.report.overallScore,
        liveAnalysis: analysis ?? target.report.liveAnalysis,
        analysisError,
      };
      next[lastIdx] = {
        ...target,
        status: ai ? 'completed' : target.status,
        estimatedScore: ai?.overallScore ?? target.estimatedScore,
        observed: countObservedIssues(updatedReport),
        report: updatedReport,
      };
      return next;
    });
  }, []);

  const openHistoryReport = useCallback((historyItem) => {
    if (!historyItem?.report) return;
    setSelectedHistoryItem(historyItem);
  }, []);

  const clearSelectedHistoryReport = useCallback(() => {
    setSelectedHistoryItem(null);
  }, []);

  const clearSubmission = useCallback(() => {
    revokeActiveUrl();
    setLatestSubmission(null);
    setSelectedHistoryItem(null);
  }, [revokeActiveUrl]);

  useEffect(() => {
    return () => {
      revokeActiveUrl();
    };
  }, [revokeActiveUrl]);

  const value = useMemo(
    () => ({
      sessionHistory,
      latestSubmission,
      selectedHistoryItem,
      saveSubmission,
      updateLatestAnalysis,
      openHistoryReport,
      clearSelectedHistoryReport,
      clearSubmission,
    }),
    [
      clearSelectedHistoryReport,
      clearSubmission,
      latestSubmission,
      openHistoryReport,
      saveSubmission,
      selectedHistoryItem,
      sessionHistory,
      updateLatestAnalysis,
    ]
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
