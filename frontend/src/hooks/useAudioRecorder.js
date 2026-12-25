import { useCallback, useEffect, useRef, useState } from 'react';

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
];

function getSupportedMimeType() {
  if (typeof window === 'undefined' || !window.MediaRecorder?.isTypeSupported) {
    return '';
  }

  return (
    PREFERRED_MIME_TYPES.find((type) =>
      window.MediaRecorder.isTypeSupported(type)
    ) || ''
  );
}

function checkRecordingSupport() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.MediaRecorder &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

function mapMediaError(error) {
  if (!error || !error.name) {
    return {
      title: 'Unable to access microphone',
      detail:
        'An unexpected error occurred while starting the recording. Please try again.',
    };
  }

  switch (error.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        title: 'Microphone permission denied',
        detail:
          'Allow microphone access in your browser site settings, then click Start Recording again.',
      };
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return {
        title: 'No microphone detected',
        detail:
          'Connect a working microphone or check your system audio input settings.',
      };
    case 'NotReadableError':
    case 'TrackStartError':
      return {
        title: 'Microphone is busy or unavailable',
        detail:
          'Another application or browser tab may be using your microphone. Close it and try again.',
      };
    case 'OverconstrainedError':
      return {
        title: 'Microphone configuration unsupported',
        detail:
          'Your selected microphone does not meet the browser audio requirements.',
      };
    case 'SecurityError':
      return {
        title: 'Recording blocked by browser security',
        detail:
          'Microphone access requires HTTPS or localhost. Open this app in a secure context.',
      };
    default:
      return {
        title: 'Recording error',
        detail:
          error.message ||
          'Something went wrong while accessing your microphone.',
      };
  }
}

/**
 * Encapsulates browser MediaRecorder audio capture, permission handling,
 * timer tracking, pause/resume support, and cleanup.
 *
 * Status values:
 * 'idle' | 'requesting' | 'recording' | 'paused' | 'stopped' | 'error'
 */
export function useAudioRecorder() {
  const isSupported = checkRecordingSupport();

  const [status, setStatus] = useState('idle');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [mimeType, setMimeType] = useState('');
  const [error, setError] = useState(null);
  const [supportsPause, setSupportsPause] = useState(true);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const audioUrlRef = useRef(null);
  const discardOnStopRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    timerRef.current = window.setInterval(() => {
      setDurationSeconds((prev) => prev + 1);
    }, 1000);
  }, [clearTimer]);

  const stopStreamTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const revokeAudioUrl = useCallback(() => {
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const startRecording = useCallback(async () => {
    if (!isSupported) {
      setError({
        title: 'Audio recording not supported',
        detail:
          'Your browser does not support the MediaRecorder API. Try using a modern version of Chrome, Edge, Firefox, or Safari.',
      });
      setStatus('error');
      return;
    }

    // Clean up any previous draft recording before requesting mic
    clearTimer();
    stopStreamTracks();
    revokeAudioUrl();
    setAudioBlob(null);
    setAudioUrl(null);
    setDurationSeconds(0);
    setError(null);
    discardOnStopRef.current = false;
    chunksRef.current = [];
    setStatus('requesting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const selectedMimeType = getSupportedMimeType();
      const recorder = selectedMimeType
        ? new window.MediaRecorder(stream, { mimeType: selectedMimeType })
        : new window.MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      setMimeType(recorder.mimeType || selectedMimeType || 'audio/webm');
      setSupportsPause(
        typeof recorder.pause === 'function' &&
          typeof recorder.resume === 'function'
      );

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        clearTimer();
        stopStreamTracks();

        if (discardOnStopRef.current) {
          discardOnStopRef.current = false;
          chunksRef.current = [];
          setStatus('idle');
          return;
        }

        const resolvedType =
          recorder.mimeType || selectedMimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: resolvedType });
        chunksRef.current = [];

        if (blob.size === 0) {
          setError({
            title: 'No audio captured',
            detail:
              'The recording was empty. Check that your microphone is not muted and try again.',
          });
          setStatus('error');
          return;
        }

        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        setAudioBlob(blob);
        setAudioUrl(url);
        setStatus('stopped');
      };

      recorder.onerror = () => {
        clearTimer();
        stopStreamTracks();
        setError({
          title: 'Recording interrupted',
          detail:
            'The browser encountered an error while recording audio. Please try again.',
        });
        setStatus('error');
      };

      recorder.start(250);
      setStatus('recording');
      startTimer();
    } catch (err) {
      clearTimer();
      stopStreamTracks();
      setError(mapMediaError(err));
      setStatus('error');
    }
  }, [clearTimer, isSupported, revokeAudioUrl, startTimer, stopStreamTracks]);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (
      recorder &&
      recorder.state === 'recording' &&
      typeof recorder.pause === 'function'
    ) {
      try {
        recorder.pause();
        clearTimer();
        setStatus('paused');
      } catch {
        setSupportsPause(false);
      }
    }
  }, [clearTimer]);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (
      recorder &&
      recorder.state === 'paused' &&
      typeof recorder.resume === 'function'
    ) {
      try {
        recorder.resume();
        setStatus('recording');
        startTimer();
      } catch {
        setSupportsPause(false);
      }
    }
  }, [startTimer]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (
      recorder &&
      (recorder.state === 'recording' || recorder.state === 'paused')
    ) {
      clearTimer();
      recorder.stop();
    }
  }, [clearTimer]);

  const discardRecording = useCallback(() => {
    clearTimer();
    const recorder = mediaRecorderRef.current;

    if (
      recorder &&
      (recorder.state === 'recording' || recorder.state === 'paused')
    ) {
      discardOnStopRef.current = true;
      recorder.stop();
    } else {
      stopStreamTracks();
      chunksRef.current = [];
      setStatus('idle');
    }

    revokeAudioUrl();
    setAudioBlob(null);
    setAudioUrl(null);
    setDurationSeconds(0);
    setError(null);
  }, [clearTimer, revokeAudioUrl, stopStreamTracks]);

  // Cleanup active streams, timers, and draft preview URL on unmount
  useEffect(() => {
    return () => {
      clearTimer();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        discardOnStopRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors during teardown
        }
      }
      stopStreamTracks();
      revokeAudioUrl();
    };
  }, [clearTimer, revokeAudioUrl, stopStreamTracks]);

  return {
    isSupported,
    status,
    durationSeconds,
    audioBlob,
    audioUrl,
    mimeType,
    error,
    supportsPause,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecording,
    discardRecording,
  };
}
