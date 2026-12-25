import { cn } from '../utils/cn';

const VARIANTS = {
  primary:
    'bg-ink text-white hover:bg-ink/90 border border-transparent shadow-xs',
  secondary:
    'bg-surface text-ink border border-border hover:bg-surface-subtle hover:border-border-strong',
  accent:
    'bg-accent text-white hover:bg-accent-hover border border-transparent shadow-xs',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-subtle hover:text-ink border border-transparent',
};

const SIZES = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-10 px-5 text-sm gap-2',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
