import { cn } from '@/lib/utils';

export type AdminStatus =
  | 'pending'
  | 'active'
  | 'suspended'
  | 'expired'
  | 'paid'
  | 'failed';

const TONES: Record<AdminStatus, string> = {
  active: 'border-admin-success-ink/25 bg-admin-success text-admin-success-ink',
  paid: 'border-admin-success-ink/25 bg-admin-success text-admin-success-ink',
  pending: 'border-admin-warning-ink/25 bg-admin-warning text-admin-warning-ink',
  suspended: 'border-admin-danger-ink/25 bg-admin-danger text-admin-danger-ink',
  failed: 'border-admin-danger-ink/25 bg-admin-danger text-admin-danger-ink',
  expired: 'border-admin-neutral-ink/20 bg-admin-neutral text-admin-neutral-ink',
};

const DOTS: Record<AdminStatus, string> = {
  active: 'bg-admin-success-ink',
  paid: 'bg-admin-success-ink',
  pending: 'bg-admin-warning-ink',
  suspended: 'bg-admin-danger-ink',
  failed: 'bg-admin-danger-ink',
  expired: 'bg-admin-neutral-ink',
};

export function AdminStatusBadge({
  status,
  children,
  className,
}: {
  status: AdminStatus;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.68rem] font-semibold',
        TONES[status],
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', DOTS[status])} aria-hidden="true" />
      {children}
    </span>
  );
}
