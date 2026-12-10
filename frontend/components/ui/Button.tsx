import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-admin-navy text-white hover:bg-admin-navy-hover',
  secondary: 'border border-admin-line bg-white text-admin-navy hover:bg-admin-bg-2',
  accent: 'bg-admin-gold text-admin-navy hover:bg-admin-gold-dark hover:text-white',
  ghost: 'text-admin-navy hover:bg-admin-gold-soft',
  danger: 'bg-admin-danger-ink text-white hover:brightness-95',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
};

export function buttonClasses(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: Props) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
