import { cn } from '@/lib/utils';
import type { DistributionSlice, SeriesPoint } from '@/lib/api/types';

export function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return key;
  try {
    return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : locale === 'en' ? 'en-US' : 'fr-FR', {
      month: 'short',
    }).format(new Date(year, month - 1, 1));
  } catch {
    return key;
  }
}

const TONES = {
  purple: { fill: 'bg-admin-purple', track: 'bg-admin-grid' },
  blue: { fill: 'bg-admin-blue', track: 'bg-admin-grid' },
  gold: { fill: 'bg-admin-gold', track: 'bg-admin-grid' },
} as const;

export type BarTone = keyof typeof TONES;

/**
 * Lightweight CSS bar chart. Renders a table-like set of columns with an
 * accessible summary for screen readers.
 */
export function BarChart({
  data,
  locale,
  tone = 'purple',
  label,
  formatValue,
  height = 150,
  className,
}: {
  data: SeriesPoint[];
  locale: string;
  tone?: BarTone;
  label: string;
  formatValue?: (value: number) => string;
  height?: number;
  className?: string;
}) {
  const max = Math.max(1, ...data.map((point) => point.value));
  const colors = TONES[tone];
  const total = data.reduce((sum, point) => sum + point.value, 0);

  return (
    <figure className={cn('w-full', className)} aria-label={label}>
      <div className="admin-scroll overflow-x-auto pb-1">
        <div className="flex min-w-[20rem] items-end gap-2 sm:gap-3" style={{ height }}>
          {data.map((point, index) => {
            const ratio = point.value / max;
            const display = formatValue ? formatValue(point.value) : String(point.value);
            return (
              <div key={point.key} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[0.62rem] font-semibold tabular-nums text-admin-ink/70 opacity-0 transition-opacity group-hover:opacity-100 sm:opacity-100">
                  {display}
                </span>
                <div className={cn('relative w-full max-w-[2.5rem] overflow-hidden rounded-t-md', colors.track)} style={{ height: '100%' }}>
                  <div
                    className={cn('admin-bar absolute inset-x-0 bottom-0 rounded-t-md', colors.fill)}
                    style={{ height: `${Math.max(ratio * 100, point.value === 0 ? 2 : 6)}%`, animationDelay: `${index * 55}ms` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex min-w-[20rem] gap-2 sm:gap-3">
          {data.map((point) => (
            <span key={point.key} className="min-w-0 flex-1 truncate text-center text-[0.62rem] font-medium text-admin-axis">
              {monthLabel(point.key, locale)}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">
        {label}: {formatValue ? formatValue(total) : total}
      </figcaption>
    </figure>
  );
}

/**
 * Subscription donut palette: navy, champagne gold and soft pink, followed by
 * the supporting chart colours. Values reference the central CSS tokens so no
 * raw hex is duplicated inside components.
 */
const SLICE_COLORS = [
  'var(--color-admin-navy)',
  'var(--color-admin-gold)',
  'var(--color-admin-pink)',
  'var(--color-admin-gold-light)',
  'var(--color-admin-blue)',
  'var(--color-admin-neutral-ink)',
];

/**
 * SVG donut chart with a legend. No chart library required.
 */
export function DonutChart({
  data,
  locale,
  centerLabel,
  formatValue,
  size = 168,
  className,
}: {
  data: DistributionSlice[];
  locale: string;
  centerLabel: string;
  formatValue?: (value: number) => string;
  size?: number;
  className?: string;
}) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);
  const radius = 54;
  const stroke = 18;
  const circumference = 2 * Math.PI * radius;

  const safeTotal = total || 1;
  // Precompute the cumulative offset for each slice (no mutation during render).
  const portions = data.map((slice) => (slice.value / safeTotal) * circumference);
  const offsets = portions.map((_, index) => portions.slice(0, index).reduce((sum, value) => sum + value, 0));

  return (
    <div className={cn('flex flex-wrap items-center gap-5', className)}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox="0 0 140 140" role="img" aria-label={centerLabel}>
          <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-admin-grid)" strokeWidth={stroke} />
          {data.map((slice, index) => {
            const portion = portions[index];
            const dash = `${portion} ${circumference - portion}`;
            const dashOffset = -offsets[index];
            if (slice.value === 0) return null;
            return (
              <circle
                key={slice.key}
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={SLICE_COLORS[index % SLICE_COLORS.length]}
                strokeWidth={stroke}
                strokeDasharray={dash}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                transform="rotate(-90 70 70)"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[1.35rem] font-bold leading-none text-admin-navy">{total}</span>
          <span className="mt-0.5 max-w-[5.4rem] text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-admin-muted">
            {centerLabel}
          </span>
        </div>
      </div>
      <ul className="min-w-[8rem] flex-1 space-y-2">
        {data.map((slice, index) => (
          <li key={slice.key} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }} aria-hidden="true" />
              <span className="truncate font-medium text-admin-ink">{slice.label}</span>
            </span>
            <span className="font-semibold tabular-nums text-admin-muted">
              {formatValue ? formatValue(slice.value) : slice.value}
            </span>
          </li>
        ))}
        {data.length === 0 && <li className="text-xs text-admin-muted">{locale === 'ar' ? 'لا توجد بيانات' : locale === 'en' ? 'No data' : 'Aucune donnée'}</li>}
      </ul>
    </div>
  );
}

/** Horizontal progress list used for plan / status distribution. */
export function ProgressList({
  items,
  formatValue,
  className,
}: {
  items: Array<{ key: string; label: string; value: number; color?: string }>;
  formatValue?: (value: number) => string;
  className?: string;
}) {
  const total = Math.max(1, items.reduce((sum, item) => sum + item.value, 0));

  return (
    <ul className={cn('space-y-3', className)}>
      {items.map((item, index) => {
        const percent = Math.round((item.value / total) * 100);
        return (
          <li key={item.key}>
            <div className="mb-1 flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium text-admin-ink">{item.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-admin-muted">
                {formatValue ? formatValue(item.value) : item.value} · {percent}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-admin-grid">
              <div
                className="admin-bar-x h-full rounded-full"
                style={{
                  width: `${Math.max(percent, item.value === 0 ? 0 : 3)}%`,
                  backgroundColor: item.color ?? SLICE_COLORS[index % SLICE_COLORS.length],
                  animationDelay: `${index * 60}ms`,
                }}
              />
            </div>
          </li>
        );
      })}
      {items.length === 0 && <li className="text-xs text-admin-muted">—</li>}
    </ul>
  );
}
