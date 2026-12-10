import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function AdminPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-xl border border-admin-line bg-white shadow-admin-card', className)}>
      {children}
    </section>
  );
}

export function AdminPanelHeader({
  title,
  subtitle,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-admin-line/80 px-4 py-3.5 sm:px-5', className)}>
      <div className="min-w-0">
        <h2 className="text-[0.95rem] font-bold text-admin-navy">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-admin-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function AdminPanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('p-4 sm:p-5', className)}>{children}</div>;
}

export function AdminEmpty({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-admin-gold-soft text-admin-gold-ink" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M4 7h16M4 12h16M4 17h9" strokeLinecap="round" />
        </svg>
      </span>
      <p className="text-sm font-semibold text-admin-navy">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-admin-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function AdminSkeletonRows({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-2" aria-hidden="true">
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="grid gap-3 rounded-lg border border-admin-line/60 px-4 py-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((__, column) => (
            <span key={column} className="h-3 animate-pulse rounded bg-admin-line/70" />
          ))}
        </div>
      ))}
    </div>
  );
}
