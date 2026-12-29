import { cn } from '../utils/cn';

const TONES = {
  neutral: 'bg-surface-subtle text-ink-secondary border-border',
  accent: 'bg-accent-soft text-[#c4b5fd] border-accent-border',
  cyan: 'bg-cyan-soft text-cyan border-cyan-border',
  success: 'bg-success-soft text-success border-success/25',
  warning: 'bg-warning-soft text-warning border-warning/25',
  danger: 'bg-danger-soft text-danger border-danger/25',
};

export function StatusBadge({ children, tone = 'neutral', dot = false, className }) {
  const DOT_COLORS = {
    neutral: 'bg-ink-muted',
    accent: 'bg-accent',
    cyan: 'bg-cyan',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.01em] whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]',
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', DOT_COLORS[tone] || DOT_COLORS.neutral)}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
