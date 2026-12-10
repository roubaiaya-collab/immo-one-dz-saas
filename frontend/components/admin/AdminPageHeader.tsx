import type { ReactNode } from 'react';

export function AdminPageHeader({
  title,
  subtitle,
  actions,
  badge = true,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  badge?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[1.45rem] font-bold tracking-[-0.02em] text-admin-navy sm:text-[1.6rem]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-[0.82rem] leading-relaxed text-admin-muted">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        {badge && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-admin-success-ink/25 bg-admin-success px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-admin-success-ink">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-admin-success-ink" />
            Super Admin
          </span>
        )}
      </div>
    </div>
  );
}
