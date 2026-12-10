import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  brand: 'bg-brand text-white',
  accent: 'bg-accent text-brand',
  soft: 'bg-brand/5 text-brand border border-brand/10',
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <div className={cn('rounded-2xl p-5 shadow-sm', TONES[tone])}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium opacity-90">{label}</p>
        {icon && <span className="opacity-80">{icon}</span>}
      </div>
      <p className="mt-2 text-3xl font-black tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs opacity-80">{hint}</p>}
    </div>
  );
}
