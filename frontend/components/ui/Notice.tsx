import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  info: 'border-admin-info-ink/20 bg-admin-info text-admin-info-ink',
  success: 'border-admin-success-ink/20 bg-admin-success text-admin-success-ink',
  error: 'border-admin-danger-ink/20 bg-admin-danger text-admin-danger-ink',
  warning: 'border-admin-warning-ink/20 bg-admin-warning text-admin-warning-ink',
} as const;

export type NoticeTone = keyof typeof TONES;

export function Notice({
  tone = 'info',
  children,
  className,
  role,
}: {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}) {
  return (
    <div
      role={role}
      className={cn('rounded-xl border px-4 py-3 text-sm', TONES[tone], className)}
    >
      {children}
    </div>
  );
}
