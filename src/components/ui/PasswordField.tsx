import { useState, forwardRef, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from './Input';

export interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
  error?: string;
  /** Defaults to hidden (passwords must be explicitly revealed). */
  defaultVisible?: boolean;
  onVisibilityChange?: (visible: boolean) => void;
}

/** Password input with show/hide toggle. Hidden by default. */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, hint, error, defaultVisible = false, onVisibilityChange, id, ...props }, ref) => {
    const [visible, setVisible] = useState(defaultVisible);
    const inputId = id ?? props.name ?? 'password';
    const toggle = () => {
      const next = !visible;
      setVisible(next);
      onVisibilityChange?.(next);
    };
    return (
      <div className="w-full">
        <label htmlFor={inputId} className="label">
          {label ?? 'Password'}
        </label>
        <div className="relative">
          <Input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            autoComplete="off"
            aria-label={label}
            error={error}
            {...props}
            data-autofocus={props.autoFocus ? '' : undefined}
            className={`pr-11 ${props.className ?? ''}`}
          />
          <button
            type="button"
            onClick={toggle}
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
          >
            {visible ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {!error && hint && <p className="mt-1.5 text-xs text-zinc-500">{hint}</p>}
      </div>
    );
  },
);
PasswordField.displayName = 'PasswordField';
