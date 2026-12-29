import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Volume2 } from 'lucide-react';
import { synthesizeSpeechAudio } from '../../utils/audioApi';
import { fetchCurrentVoice, speakWithClonedVoice } from '../../utils/voiceApi';
import {
  isBulbulLanguageEnabled,
  isCloneLanguageSupported,
} from '../../config/languages';
import { validateSpeakableText } from '../../utils/speechText';
import { cn } from '../../utils/cn';

// Share a single in-flight fetch across all ListenButtons mounted on the same report page
let cachedVoicePromise = null;
const VOICE_CHANGED_EVENT = 'convolift:voice-changed';

export const notifyVoiceChanged = () => {
  cachedVoicePromise = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(VOICE_CHANGED_EVENT));
  }
};

const loadSavedVoiceOnce = () => {
  if (!cachedVoicePromise) {
    cachedVoicePromise = fetchCurrentVoice().catch(() => null);
  }
  return cachedVoicePromise;
};

export const resolvePlaybackState = ({
  language = 'en-IN',
  hasSavedVoice = false,
  requestedMode = 'bulbul',
}) => {
  const bulbulSupported = isBulbulLanguageEnabled(language);
  const cloneSupported = Boolean(hasSavedVoice) && isCloneLanguageSupported(language);
  const anyVoiceSupported = bulbulSupported || cloneSupported;

  let effectiveMode = 'none';
  let notice = null;

  if (bulbulSupported && cloneSupported) {
    effectiveMode = requestedMode === 'cloned' ? 'cloned' : 'bulbul';
  } else if (bulbulSupported && !cloneSupported) {
    effectiveMode = 'bulbul';
    if (hasSavedVoice) {
      notice = `My Voice does not support ${language}; using Standard Voice.`;
    }
  } else if (!bulbulSupported && cloneSupported) {
    effectiveMode = 'cloned';
    notice = `Standard Voice is not yet enabled for ${language}; using My Voice.`;
  } else {
    effectiveMode = 'none';
    notice = `Neither Standard Voice nor My Voice supports ${language}.`;
  }

  return {
    bulbulSupported,
    cloneSupported,
    anyVoiceSupported,
    effectiveMode,
    showSelector: bulbulSupported && cloneSupported,
    notice,
  };
};

export function ListenButton({ text, language = 'en-IN', className }) {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(null);
  const [savedVoice, setSavedVoice] = useState(null);
  const [voiceMode, setVoiceMode] = useState('bulbul'); // 'bulbul' | 'cloned'

  const audioRef = useRef(null);
  const objectUrlRef = useRef(null);
  const lastKeyRef = useRef(null);
  const inFlightRef = useRef(false);

  const {
    bulbulSupported,
    cloneSupported,
    anyVoiceSupported,
    effectiveMode,
    showSelector,
    notice,
  } = resolvePlaybackState({
    language,
    hasSavedVoice: Boolean(savedVoice),
    requestedMode: voiceMode,
  });

  const textCheck = validateSpeakableText(text, {
    maxLength: effectiveMode === 'cloned' ? 1000 : 2500,
  });
  const canSpeak = anyVoiceSupported && textCheck.valid;

  const cleanupAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onpause = null;
      audioRef.current.onplay = null;
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setIsPlaying(false);
  };

  useEffect(() => {
    let active = true;
    const sync = () => {
      loadSavedVoiceOnce().then((voice) => {
        if (!active) return;
        setSavedVoice(voice || null);
        if (!voice) {
          setVoiceMode('bulbul');
        }
      });
    };
    sync();
    window.addEventListener(VOICE_CHANGED_EVENT, sync);
    return () => {
      active = false;
      window.removeEventListener(VOICE_CHANGED_EVENT, sync);
      cleanupAudio();
    };
  }, []);

  useEffect(() => {
    const key = `${effectiveMode}::${language}::${text}`;
    if (lastKeyRef.current && lastKeyRef.current !== key) {
      cleanupAudio();
      setError(null);
    }
    lastKeyRef.current = key;
  }, [effectiveMode, text, language]);

  const handleClick = async () => {
    if (inFlightRef.current || isLoading || !canSpeak || effectiveMode === 'none') {
      return;
    }

    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        try {
          await audioRef.current.play();
        } catch {
          setError('Could not play audio in this browser.');
        }
      }
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);
    setError(null);

    try {
      const blob =
        effectiveMode === 'cloned'
          ? await speakWithClonedVoice({ text: textCheck.text, language })
          : await synthesizeSpeechAudio({ text: textCheck.text, language });

      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;

      const audio = new Audio(url);
      audio.onplay = () => setIsPlaying(true);
      audio.onpause = () => setIsPlaying(false);
      audio.onended = () => setIsPlaying(false);
      audioRef.current = audio;

      await audio.play();
    } catch (err) {
      cleanupAudio();
      setError(
        err?.message ||
          (effectiveMode === 'cloned'
            ? 'Could not generate cloned speech. Try Standard Bulbul voice.'
            : 'Could not generate speech.')
      );
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className={cn('inline-flex flex-col items-start gap-1', className)}>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleClick}
          disabled={isLoading || !canSpeak}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            isPlaying
              ? 'border-accent-border bg-accent-soft text-accent'
              : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink',
            (isLoading || !canSpeak) && 'cursor-not-allowed opacity-70'
          )}
          aria-label={isPlaying ? 'Pause speech' : 'Listen to suggested sentence'}
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
          ) : isPlaying ? (
            <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
          <span>{isLoading ? 'Loading…' : isPlaying ? 'Pause' : 'Listen'}</span>
        </button>

        {showSelector && (
          <select
            aria-label="Playback voice source"
            value={effectiveMode}
            onChange={(e) => setVoiceMode(e.target.value)}
            disabled={isLoading}
            className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-ink-secondary focus:border-accent focus:outline-none disabled:opacity-60"
          >
            <option value="bulbul">Standard Voice</option>
            <option value="cloned">My Voice</option>
          </select>
        )}
      </div>

      {anyVoiceSupported && !textCheck.valid && (
        <span className="max-w-full text-[11px] leading-snug text-ink-muted wrap-anywhere">
          {textCheck.reason}
        </span>
      )}

      {notice && (
        <span className="max-w-full text-[11px] leading-snug text-ink-muted wrap-anywhere">
          {notice}
        </span>
      )}

      {error && (
        <span className="max-w-full text-[11px] leading-snug text-warning wrap-anywhere" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
