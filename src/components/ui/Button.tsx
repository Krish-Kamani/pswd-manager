import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'icon';

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';

const variants: Record<Variant, string> = {
  primary:
    'bg-vault-accent text-emerald-950 hover:bg-emerald-300 active:bg-emerald-400 focus-visible:outline-vault-accent',
  secondary:
    'bg-vault-raised text-zinc-200 border border-vault-border hover:bg-zinc-800 hover:text-white focus-visible:outline-vault-accent',
  ghost:
    'text-zinc-300 hover:bg-white/5 hover:text-white focus-visible:outline-vault-accent',
  danger:
    'bg-rose-600/90 text-white hover:bg-rose-500 focus-visible:outline-rose-500',
  outline:
    'border border-vault-border bg-transparent text-zinc-300 hover:bg-white/5 hover:text-white focus-visible:outline-vault-accent',
};

const sizes: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
  icon: 'h-9 w-9 p-0',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, className = '', children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
