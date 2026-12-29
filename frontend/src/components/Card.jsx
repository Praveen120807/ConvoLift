import { cn } from '../utils/cn';

export function Card({
  children,
  className,
  padding = 'md',
  elevated = false,
  interactive = false,
}) {
  const paddingMap = {
    none: '',
    sm: 'p-4',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  return (
    <div
      className={cn(
        'rounded-xl border border-border/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-all duration-150',
        elevated ? 'bg-surface-subtle' : 'bg-surface',
        interactive &&
          'hover:border-border-strong hover:bg-[#19233b] hover:shadow-lg hover:shadow-black/25',
        paddingMap[padding],
        className
      )}
    >
      {children}
    </div>
  );
}
