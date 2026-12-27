import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { PROGRESS_HISTORY, buildSimulatedReport } from '../data/mockData';
import { countObservedIssues } from '../utils/progressCalculations';

const SessionContext = createContext(null);

/**
 * Holds session-scoped recording audio, simulated reports, the currently
 * selected report, and the unified Progress history (mock baseline + any
 * recordings submitted during this browser session).
 */
export function SessionProvider({ children }) {
  const [sessionHistory, setSessionHistory] = useState(PROGRESS_HISTORY);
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
    ({ prompt, audioBlob, durationSeconds, mimeType, transcription = null }) => {
      revokeActiveUrl();

      const sessionAudioUrl = URL.createObjectURL(audioBlob);
      activeUrlRef.current = sessionAudioUrl;

      const simulatedReport = buildSimulatedReport(prompt, durationSeconds);
      const reportWithTranscription = transcription
        ? {
            ...simulatedReport,
            liveTranscription: transcription,
          }
        : simulatedReport;
      const submissionId = `sub-${Date.now()}`;

      const newSubmission = {
        id: submissionId,
        prompt,
        audioBlob,
        audioUrl: sessionAudioUrl,
        mimeType,
        durationSeconds,
        submittedAt: reportWithTranscription.recordedAt,
        report: reportWithTranscription,
      };

      const historyEntry = {
        id: submissionId,
        title: reportWithTranscription.sessionTitle,
        category: prompt.category,
        question: prompt.question,
        date: reportWithTranscription.recordedAt,
        durationSeconds: Math.max(1, durationSeconds),
        status: 'completed',
        estimatedScore: reportWithTranscription.overallScore,
        observed: countObservedIssues(reportWithTranscription),
        isSessionRecording: true,
        report: reportWithTranscription,
      };

      setSelectedHistoryItem(null);
      setLatestSubmission(newSubmission);
      setSessionHistory((prev) => [...prev, historyEntry]);
    },
    [revokeActiveUrl]
  );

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
