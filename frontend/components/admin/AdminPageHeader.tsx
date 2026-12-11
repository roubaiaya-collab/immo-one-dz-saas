import type { ReactNode } from 'react';

export function AdminPageHeader({
  title,
  subtitle,
  actions,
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
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
