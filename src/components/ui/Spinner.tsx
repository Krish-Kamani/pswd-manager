import { Loader2 } from 'lucide-react';

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="flex items-center justify-center gap-2 text-sm text-zinc-500"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function FullScreenLoader({ label = 'Preparing your vault' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-vault-bg">
      <Spinner label={label} />
    </div>
  );
}
