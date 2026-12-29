import { cn } from '../utils/cn';

const VARIANTS = {
  primary:
    'bg-brand-gradient text-white hover:brightness-110 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_10px_rgba(139,92,246,0.24)]',
  secondary:
    'bg-surface-subtle text-ink border border-border/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] hover:bg-[#23314f] hover:border-border-strong',
  accent:
    'bg-brand-gradient text-white hover:brightness-110 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_2px_10px_rgba(139,92,246,0.24)]',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-surface-subtle/80 hover:text-ink border border-transparent',
  danger:
    'bg-danger-soft text-danger border border-danger/30 hover:bg-danger/20 hover:border-danger/45',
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
        'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
