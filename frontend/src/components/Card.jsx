import { cn } from '../utils/cn';

export function Card({
  children,
  className,
  padding = 'md',
  elevated = false,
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
        'rounded-xl border border-border transition-colors duration-150',
        elevated ? 'bg-surface-subtle' : 'bg-surface',
        paddingMap[padding],
        className
      )}
    >
      {children}
    </div>
  );
}
