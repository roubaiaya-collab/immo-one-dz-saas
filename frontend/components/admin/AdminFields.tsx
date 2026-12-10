import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function AdminInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-9 w-full rounded-lg border border-admin-line-light bg-white px-3 text-[0.82rem] text-admin-ink placeholder:text-admin-muted-soft',
        'focus:border-admin-gold focus:outline-none focus:ring-2 focus:ring-admin-gold/20 disabled:bg-admin-bg-2 disabled:text-admin-muted',
        className,
      )}
      {...props}
    />
  );
}

export function AdminSelect({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-9 w-full rounded-lg border border-admin-line-light bg-white px-2.5 text-[0.82rem] text-admin-ink',
        'focus:border-admin-gold focus:outline-none focus:ring-2 focus:ring-admin-gold/20 disabled:bg-admin-bg-2 disabled:text-admin-muted',
        className,
      )}
      {...props}
    />
  );
}

export function AdminTextarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-admin-line-light bg-white px-3 py-2 text-[0.82rem] text-admin-ink placeholder:text-admin-muted-soft',
        'focus:border-admin-gold focus:outline-none focus:ring-2 focus:ring-admin-gold/20 disabled:bg-admin-bg-2 disabled:text-admin-muted',
        className,
      )}
      {...props}
    />
  );
}

export function AdminField({
  label,
  htmlFor,
  hint,
  error,
  required,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={cn('block', className)}>
      <span className="mb-1 block text-[0.72rem] font-semibold text-admin-ink">
        {label}
        {required && (
          <span className="ms-1 text-admin-danger-ink" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {children}
      {hint && !error && <span className="mt-1 block text-[0.68rem] leading-snug text-admin-muted">{hint}</span>}
      {error && (
        <span className="mt-1 block text-[0.68rem] font-medium text-admin-danger-ink" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

export function AdminToggle({
  checked,
  onChange,
  label,
  description,
  id,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  id: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-admin-line/70 bg-admin-bg/60 px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-[0.8rem] font-semibold text-admin-ink">{label}</p>
        {description && <p className="mt-0.5 text-[0.68rem] leading-snug text-admin-muted">{description}</p>}
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-label={typeof label === 'string' ? label : undefined}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-admin-navy' : 'bg-admin-line',
        )}
      >
        <span
          className={cn(
            'h-4 w-4 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-[1.15rem] rtl:-translate-x-[1.15rem]' : 'translate-x-0.5 rtl:-translate-x-0.5',
          )}
        />
      </button>
    </div>
  );
}
