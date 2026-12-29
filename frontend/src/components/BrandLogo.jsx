import logoUrl from '../assets/logo.svg';
import { APP_INFO } from '../data/questions';
import { cn } from '../utils/cn';

export function BrandLogo({ showTagline = false, compact = false, className }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <img
        src={logoUrl}
        alt={`${APP_INFO.name} logo`}
        className={cn('shrink-0 rounded-lg', compact ? 'h-7 w-7' : 'h-8 w-8')}
      />
      <div className="min-w-0 leading-tight">
        <div
          className={cn(
            'font-semibold tracking-tight text-ink',
            compact ? 'text-sm' : 'text-[15px]'
          )}
        >
          {APP_INFO.name}
        </div>
        {showTagline && (
          <p className="mt-0.5 text-[10.5px] leading-snug font-medium text-ink-muted">
            {APP_INFO.tagline}
          </p>
        )}
      </div>
    </div>
  );
}
