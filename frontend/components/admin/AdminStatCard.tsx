import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type AdminStatTone = 'gold' | 'blue' | 'green' | 'pink' | 'navy' | 'white';

const TONES: Record<AdminStatTone, { card: string; icon: string; value: string; label: string }> = {
  gold: {
    card: 'border-admin-card-gold-line bg-admin-card-gold',
    icon: 'bg-white/60 text-admin-gold-ink',
    value: 'text-admin-navy',
    label: 'text-admin-gold-ink',
  },
  blue: {
    card: 'border-admin-card-blue-line bg-admin-card-blue',
    icon: 'bg-white/70 text-admin-info-ink',
    value: 'text-admin-navy',
    label: 'text-admin-info-ink',
  },
  green: {
    card: 'border-admin-card-green-line bg-admin-card-green',
    icon: 'bg-white/70 text-admin-success-ink',
    value: 'text-admin-navy',
    label: 'text-admin-success-ink',
  },
  pink: {
    card: 'border-admin-card-pink-line bg-admin-card-pink',
    icon: 'bg-white/70 text-admin-danger-ink',
    value: 'text-admin-navy',
    label: 'text-admin-danger-ink',
  },
  navy: {
    card: 'border-admin-navy-deep bg-admin-navy text-white',
    icon: 'bg-white/10 text-admin-gold',
    value: 'text-white',
    label: 'text-white/70',
  },
  white: {
    card: 'border-admin-line bg-white',
    icon: 'bg-admin-gold-soft text-admin-gold-ink',
    value: 'text-admin-navy',
    label: 'text-admin-muted',
  },
};

export function AdminStatCard({
  label,
  value,
  hint,
  icon,
  tone = 'white',
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: AdminStatTone;
  className?: string;
}) {
  const styles = TONES[tone];

  return (
    <article className={cn('rounded-xl border p-4 shadow-admin-card', styles.card, className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn('text-[0.68rem] font-semibold uppercase tracking-[0.09em]', styles.label)}>{label}</p>
          <p className={cn('mt-1.5 text-[1.55rem] font-bold leading-none tracking-[-0.02em]', styles.value)}>{value}</p>
          {hint && <p className={cn('mt-1.5 text-[0.7rem] leading-snug', tone === 'navy' ? 'text-white/65' : 'text-admin-muted')}>{hint}</p>}
        </div>
        {icon && <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg', styles.icon)}>{icon}</span>}
      </div>
    </article>
  );
}
