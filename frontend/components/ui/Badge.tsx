import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone = 'pending' | 'active' | 'suspended' | 'neutral' | 'info' | 'danger';

const TONES: Record<BadgeTone, string> = {
  pending: 'bg-amber-100 text-amber-800',
  active: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-rose-100 text-rose-800',
  neutral: 'bg-surface-2 text-muted',
  info: 'bg-brand/10 text-brand',
  danger: 'bg-rose-100 text-rose-800',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
