import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Volume2 } from 'lucide-react';
import { synthesizeSpeechAudio } from '../../utils/audioApi';
import { cn } from '../../utils/cn';

export function ListenButton({ text, language = 'en-IN', className }) {
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [error, setError] = useState(null);

  const audioRef = useRef(null);
  const objectUrlRef = useRef(null);
  const lastTextRef = useRef(null);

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
    return () => {
      cleanupAudio();
    };
  }, []);

  useEffect(() => {
    const key = `${language}::${text}`;
    if (lastTextRef.current && lastTextRef.current !== key) {
      cleanupAudio();
      setError(null);
    }
    lastTextRef.current = key;
  }, [text, language]);

  const handleClick = async () => {
    if (isLoading || !text?.trim()) return;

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

    setIsLoading(true);
    setError(null);

    try {
      const blob = await synthesizeSpeechAudio({ text, language });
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
      setError(err?.message || 'Could not generate speech.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn('inline-flex flex-col items-start gap-1', className)}>
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading || !text?.trim()}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          isPlaying
            ? 'border-accent-border bg-accent-soft text-accent'
            : 'border-border bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink',
          isLoading && 'cursor-not-allowed opacity-70'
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

      {error && (
        <span className="max-w-full text-[11px] leading-snug text-warning wrap-anywhere" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
