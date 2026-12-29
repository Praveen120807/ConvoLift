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
import {
  fetchReportBySessionId,
  fetchUserSessions,
} from '../utils/audioApi';
import { useAuth } from './AuthContext';

const SessionContext = createContext(null);
const ACTIVE_SESSION_KEY = 'convolift_active_session_id';

const readStoredActiveSessionId = () => {
  try {
    return window.sessionStorage.getItem(ACTIVE_SESSION_KEY) || null;
  } catch {
    return null;
  }
};

const writeStoredActiveSessionId = (sessionId) => {
  try {
    if (sessionId) {
      window.sessionStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
    } else {
      window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};

function buildLiveReport({
  id = null,
  prompt,
  durationSeconds,
  recordedAt = null,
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
    id,
    sessionTitle: `${prompt.category} Practice Answer`,
    question: prompt.question,
    category: prompt.category,
    recordedAt: recordedAt || new Date().toISOString(),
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
    fillerWords: Array.isArray(analysis?.fillerWords)
      ? analysis.fillerWords
      : [],
    fillerAnalysis: analysis?.fillerAnalysis ?? null,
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

function mapSessionDtoToHistoryEntry(sessionDto) {
  const statusMap = {
    COMPLETED: 'completed',
    NEEDS_RETRY: 'needs_retry',
    ANALYSIS_FAILED: 'pending_analysis',
    TRANSCRIBED: 'pending_analysis',
    CREATED: 'created',
  };

  return {
    id: sessionDto.id,
    sessionId: sessionDto.id,
    reportId: sessionDto.reportId || null,
    title: `${sessionDto.category} Practice Answer`,
    category: sessionDto.category,
    question: sessionDto.question,
    date: sessionDto.createdAt,
    durationSeconds: Math.max(1, sessionDto.durationSeconds || 1),
    status: statusMap[sessionDto.status] || 'created',
    estimatedScore:
      typeof sessionDto.overallScore === 'number'
        ? sessionDto.overallScore
        : null,
    observed: sessionDto.observed || {
      grammarIssues: 0,
      vocabularyIssues: 0,
      fillerWords: 0,
    },
    isSessionRecording: true,
    report: null,
  };
}

function mapReportDtoToUiReport(reportDto) {
  return buildLiveReport({
    id: reportDto.id,
    prompt: {
      question: reportDto.question || 'Interview question',
      category: reportDto.category || 'Introduction',
    },
    durationSeconds: reportDto.durationSeconds || 1,
    recordedAt: reportDto.createdAt,
    transcription: reportDto.transcription || null,
    analysis: {
      analysis: reportDto.analysis,
      provider: reportDto.provider || 'Sarvam 105B',
      model: reportDto.model || 'sarvam-105b',
    },
    analysisError: null,
  });
}

export function SessionProvider({ children }) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [sessionHistory, setSessionHistory] = useState([]);
  const [latestSubmission, setLatestSubmission] = useState(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const [activeSessionId, setActiveSessionIdState] = useState(() =>
    readStoredActiveSessionId()
  );
  const [isHydratingHistory, setIsHydratingHistory] = useState(false);
  const [historyError, setHistoryError] = useState(null);

  const activeUrlRef = useRef(null);
  const prevUserIdRef = useRef(user?.id ?? null);

  const revokeActiveUrl = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  const setActiveSessionId = useCallback((sessionId) => {
    const clean =
      typeof sessionId === 'string' && sessionId.trim().length > 0
        ? sessionId.trim()
        : null;
    setActiveSessionIdState(clean);
    writeStoredActiveSessionId(clean);
  }, []);

  const clearActiveSessionId = useCallback(() => {
    setActiveSessionIdState(null);
    writeStoredActiveSessionId(null);
  }, []);

  const clearAllUserData = useCallback(() => {
    revokeActiveUrl();
    setSessionHistory([]);
    setLatestSubmission(null);
    setSelectedHistoryItem(null);
    setActiveSessionIdState(null);
    writeStoredActiveSessionId(null);
    setHistoryError(null);
  }, [revokeActiveUrl]);

  // Ensure one user's in-memory data can never leak to another user
  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (prevUserIdRef.current !== nextUserId) {
      prevUserIdRef.current = nextUserId;
      clearAllUserData();
    }
  }, [user?.id, clearAllUserData]);

  const hydrateHistory = useCallback(async () => {
    if (!isAuthenticated) return [];
    setIsHydratingHistory(true);
    setHistoryError(null);
    try {
      const sessions = await fetchUserSessions();
      const mapped = sessions.map(mapSessionDtoToHistoryEntry);
      setSessionHistory(mapped);
      return mapped;
    } catch (err) {
      setHistoryError(
        err?.message || 'Could not load your interview history.'
      );
      return [];
    } finally {
      setIsHydratingHistory(false);
    }
  }, [isAuthenticated]);

  // Hydrate history from Neon PostgreSQL once auth finishes initializing
  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return;
    hydrateHistory();
  }, [authLoading, isAuthenticated, user?.id, hydrateHistory]);

  const loadReportBySessionId = useCallback(async (sessionId) => {
    const cleanId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (!cleanId) return null;

    const reportDto = await fetchReportBySessionId(cleanId);
    if (!reportDto) return null;

    const uiReport = mapReportDtoToUiReport(reportDto);
    const hydratedItem = {
      id: cleanId,
      sessionId: cleanId,
      reportId: reportDto.id,
      title: uiReport.sessionTitle,
      category: uiReport.category,
      question: uiReport.question,
      date: uiReport.recordedAt,
      durationSeconds: uiReport.durationSeconds,
      status:
        uiReport.liveAnalysis?.analysis?.relevance?.status === 'IRRELEVANT' ||
        uiReport.liveAnalysis?.analysis?.relevance?.status ===
          'INSUFFICIENT_INFORMATION'
          ? 'needs_retry'
          : 'completed',
      estimatedScore: uiReport.overallScore,
      observed: countObservedIssues(uiReport),
      isSessionRecording: true,
      report: uiReport,
    };

    setSelectedHistoryItem(hydratedItem);
    setActiveSessionId(cleanId);
    return hydratedItem;
  }, [setActiveSessionId]);

  const saveSubmission = useCallback(
    ({
      prompt,
      audioBlob,
      durationSeconds,
      mimeType,
      transcription = null,
      analysis = null,
      analysisError = null,
      sessionId = null,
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
      const resolvedSessionId =
        typeof sessionId === 'string' && sessionId.trim().length > 0
          ? sessionId.trim()
          : activeSessionId;
      const submissionId = resolvedSessionId || `sub-${Date.now()}`;

      if (resolvedSessionId) {
        setActiveSessionId(resolvedSessionId);
      }

      const newSubmission = {
        id: submissionId,
        sessionId: resolvedSessionId || null,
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
        sessionId: resolvedSessionId || null,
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
      setSessionHistory((prev) => [
        historyEntry,
        ...prev.filter((item) => item.id !== submissionId),
      ]);
    },
    [activeSessionId, revokeActiveUrl, setActiveSessionId]
  );

  const updateLatestAnalysis = useCallback((analysis, analysisError = null) => {
    setLatestSubmission((prev) => {
      if (!prev) return prev;
      const ai = analysis?.analysis ?? null;
      const relevanceStatus = ai?.relevance?.status ?? null;
      const isNonScorable =
        relevanceStatus === 'IRRELEVANT' ||
        relevanceStatus === 'INSUFFICIENT_INFORMATION';
      const updatedReport = {
        ...prev.report,
        overallScore: isNonScorable
          ? null
          : (ai?.overallScore ?? prev.report.overallScore),
        scoreLabel: isNonScorable
          ? 'Not Scored'
          : ai
            ? 'Indicative Score · Sarvam 105B'
            : prev.report.scoreLabel,
        summary:
          (isNonScorable ? ai?.message : ai?.strengths?.[0]) ||
          ai?.relevance?.reason ||
          prev.report.summary,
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
        fillerWords: Array.isArray(analysis?.fillerWords)
          ? analysis.fillerWords
          : prev.report.fillerWords,
        fillerAnalysis: analysis?.fillerAnalysis ?? prev.report.fillerAnalysis,
        analysisError,
      };
      return { ...prev, report: updatedReport };
    });

    setSessionHistory((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      const target = next[0];
      if (!target?.isSessionRecording) return prev;
      const ai = analysis?.analysis ?? null;
      const isNonScorable =
        ai?.relevance?.status === 'IRRELEVANT' ||
        ai?.relevance?.status === 'INSUFFICIENT_INFORMATION';
      const updatedReport = target.report
        ? {
            ...target.report,
            overallScore: isNonScorable ? null : (ai?.overallScore ?? target.report.overallScore),
            liveAnalysis: analysis ?? target.report.liveAnalysis,
            analysisError,
          }
        : null;
      next[0] = {
        ...target,
        status: ai ? (isNonScorable ? 'needs_retry' : 'completed') : target.status,
        estimatedScore: isNonScorable ? null : (ai?.overallScore ?? target.estimatedScore),
        observed: updatedReport ? countObservedIssues(updatedReport) : target.observed,
        report: updatedReport,
      };
      return next;
    });
  }, []);

  const openHistoryReport = useCallback((historyItem) => {
    if (!historyItem) return;
    setSelectedHistoryItem(historyItem);
    if (historyItem.sessionId) {
      setActiveSessionId(historyItem.sessionId);
    }
  }, [setActiveSessionId]);

  const clearSelectedHistoryReport = useCallback(() => {
    setSelectedHistoryItem(null);
  }, []);

  const clearSubmission = useCallback(() => {
    revokeActiveUrl();
    setLatestSubmission(null);
    setSelectedHistoryItem(null);
    clearActiveSessionId();
  }, [clearActiveSessionId, revokeActiveUrl]);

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
      activeSessionId,
      isHydratingHistory,
      historyError,
      setActiveSessionId,
      clearActiveSessionId,
      hydrateHistory,
      loadReportBySessionId,
      saveSubmission,
      updateLatestAnalysis,
      openHistoryReport,
      clearSelectedHistoryReport,
      clearSubmission,
      clearAllUserData,
    }),
    [
      activeSessionId,
      clearActiveSessionId,
      clearAllUserData,
      clearSelectedHistoryReport,
      clearSubmission,
      historyError,
      hydrateHistory,
      isHydratingHistory,
      latestSubmission,
      loadReportBySessionId,
      openHistoryReport,
      saveSubmission,
      selectedHistoryItem,
      sessionHistory,
      setActiveSessionId,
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
