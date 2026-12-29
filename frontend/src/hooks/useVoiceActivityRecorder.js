import { useCallback, useEffect, useRef, useState } from 'react';

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

const getSupportedMimeType = () => {
  if (typeof window === 'undefined' || !window.MediaRecorder?.isTypeSupported) {
    return '';
  }
  return PREFERRED_MIME_TYPES.find((t) => window.MediaRecorder.isTypeSupported(t)) || '';
};

const isRecordingSupported = () =>
  typeof window !== 'undefined' &&
  Boolean(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);

/**
 * Voice Activity Detection (VAD) recorder for live Test interviews.
 * - Uses Web Audio AnalyserNode RMS energy to detect speech vs silence.
 * - Ignores short natural pauses (< silenceTimeoutMs) before auto-submitting.
 * - Collects real speechMetrics (activeSpeechSeconds, pauseCount, totalDurationSeconds).
 * - Always supports manual stop ("Finish Answer") as fallback.
 */
export function useVoiceActivityRecorder({
  speechThreshold = 0.018,
  silenceTimeoutMs = 2300,
  minSpeechBeforeAutoStopMs = 900,
  maxTurnDurationMs = 150000,
} = {}) {
  const supported = isRecordingSupported();
  const [micPermission, setMicPermission] = useState('prompt'); // 'prompt' | 'granted' | 'denied' | 'unsupported'
  const [isListening, setIsListening] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [speechDetected, setSpeechDetected] = useState(false);
  const [error, setError] = useState(null);

  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const chunksRef = useRef([]);
  const onCompleteRef = useRef(null);
  const stoppedManuallyRef = useRef(false);

  const stopResources = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
    setIsListening(false);
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    if (!supported) setMicPermission('unsupported');
    return () => {
      stopResources();
    };
  }, [supported, stopResources]);

  const requestPermission = useCallback(async () => {
    if (!supported) {
      setMicPermission('unsupported');
      setError('Microphone recording is not supported in this browser.');
      return false;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      setMicPermission('granted');
      setError(null);
      return true;
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setMicPermission(denied ? 'denied' : 'prompt');
      setError(
        denied
          ? 'Microphone permission was denied. Allow microphone access in browser settings to continue.'
          : err?.message || 'Could not access your microphone.'
      );
      return false;
    }
  }, [supported]);

  const stopListening = useCallback(() => {
    stoppedManuallyRef.current = true;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    } else {
      stopResources();
    }
  }, [stopResources]);

  const startListening = useCallback(
    async ({ onAnswerCaptured, autoStopEnabled = true } = {}) => {
      if (!supported) {
        setError('Microphone recording is not supported in this browser.');
        return false;
      }

      stopResources();
      setError(null);
      setSpeechDetected(false);
      stoppedManuallyRef.current = false;
      onCompleteRef.current = onAnswerCaptured || null;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setMicPermission('granted');
      } catch (err) {
        const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
        setMicPermission(denied ? 'denied' : 'prompt');
        setError(
          denied
            ? 'Microphone permission denied. Enable microphone access and click Resume Mic.'
            : err?.message || 'Could not start microphone.'
        );
        return false;
      }

      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      const startedAt = performance.now();
      let activeSpeechMs = 0;
      let lastFrameAt = startedAt;
      let lastVoiceAt = startedAt;
      let hasSpoken = false;
      let inPause = false;
      let pauseCount = 0;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const totalDurationSeconds = Math.max(
          1,
          Math.round((performance.now() - startedAt) / 1000)
        );
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        });
        const metrics = {
          totalDurationSeconds,
          activeSpeechSeconds: Math.round(activeSpeechMs / 1000),
          pauseCount,
          speechDetected: hasSpoken,
        };
        const cb = onCompleteRef.current;
        stopResources();
        if (cb) {
          cb({
            audioBlob: blob,
            mimeType: blob.type,
            audioDurationSeconds: totalDurationSeconds,
            speechMetrics: metrics,
          });
        }
      };

      recorder.start(250);
      setIsListening(true);

      // Web Audio RMS Voice Activity Detection loop
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const buffer = new Float32Array(analyser.fftSize);

        const tick = () => {
          if (!recorderRef.current || recorderRef.current.state !== 'recording') return;
          const now = performance.now();
          const dt = Math.min(200, now - lastFrameAt);
          lastFrameAt = now;

          analyser.getFloatTimeDomainData(buffer);
          let sumSq = 0;
          for (let i = 0; i < buffer.length; i++) {
            sumSq += buffer[i] * buffer[i];
          }
          const rms = Math.sqrt(sumSq / buffer.length);
          setAudioLevel(Math.min(1, rms * 10));

          if (rms >= speechThreshold) {
            if (!hasSpoken) {
              hasSpoken = true;
              setSpeechDetected(true);
            }
            if (inPause) {
              inPause = false;
            }
            activeSpeechMs += dt;
            lastVoiceAt = now;
          } else if (hasSpoken) {
            const silenceElapsed = now - lastVoiceAt;
            // Count meaningful pauses (> 800ms) while distinguishing from short breath pauses
            if (!inPause && silenceElapsed > 800) {
              inPause = true;
              pauseCount += 1;
            }
            if (
              autoStopEnabled &&
              activeSpeechMs >= minSpeechBeforeAutoStopMs &&
              silenceElapsed >= silenceTimeoutMs
            ) {
              recorderRef.current.stop();
              return;
            }
          }

          if (now - startedAt >= maxTurnDurationMs) {
            recorderRef.current.stop();
            return;
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      }

      return true;
    },
    [
      supported,
      stopResources,
      speechThreshold,
      silenceTimeoutMs,
      minSpeechBeforeAutoStopMs,
      maxTurnDurationMs,
    ]
  );

  return {
    supported,
    micPermission,
    isListening,
    audioLevel,
    speechDetected,
    error,
    requestPermission,
    startListening,
    stopListening,
  };
}
