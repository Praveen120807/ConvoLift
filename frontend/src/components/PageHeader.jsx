import { cn } from '../utils/cn';

export function PageHeader({ eyebrow, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-2">
        {eyebrow && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-cyan uppercase">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan" aria-hidden="true" />
            <span>{eyebrow}</span>
          </div>
        )}
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-ink sm:text-[32px]">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
