import { useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';
import { useClipboard } from '@/hooks/useClipboard';

/**
 * A masked value with reveal and copy actions. Used for passwords and any
 * custom field marked sensitive. Reveal state resets when the value changes.
 */
export function SecretField({
  value,
  label,
  target = 'password',
  className = '',
}: {
  value: string;
  label: string;
  target?: 'password' | 'text';
  className?: string;
}) {
  const { copy } = useClipboard();
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await copy(value, target);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const mask = value.replace(/./g, '\u2022');

  return (
    <div className={className}>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
        {label}
      </p>
      <div className="flex items-center gap-2">
        <code
          aria-label={`${label}${revealed ? '' : ' (hidden)'}`}
          className="min-w-0 flex-1 truncate rounded-lg border border-vault-border bg-vault-bg px-3 py-2 text-sm text-zinc-200"
        >
          {revealed ? value : value ? mask : <span className="text-zinc-600">Empty</span>}
        </code>
        <button
          type="button"
          onClick={() => setRevealed((v) => !v)}
          aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
          aria-pressed={revealed}
          className="rounded-lg border border-vault-border p-2 text-zinc-400 transition hover:text-white"
        >
          {revealed ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label={`Copy ${label}`}
          className="rounded-lg border border-vault-border p-2 text-zinc-400 transition hover:text-white"
        >
          {copied ? <Check className="h-4 w-4 text-vault-accent" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </div>
  );
}
