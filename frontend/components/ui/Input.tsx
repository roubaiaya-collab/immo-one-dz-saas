import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-muted/70',
        'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink',
        'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-muted/70',
        'focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15',
        className,
      )}
      {...props}
    />
  );
}
