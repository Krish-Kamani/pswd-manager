import { ShieldCheck } from 'lucide-react';

/** PSWD Manager brand mark. */
export function Logo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'h-12 w-12' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  const icon = size === 'lg' ? 'h-6 w-6' : size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div
      aria-hidden
      className={`${box} flex shrink-0 items-center justify-center rounded-2xl bg-vault-accentDim ring-1 ring-vault-accent/30`}
    >
      <ShieldCheck className={`${icon} text-vault-accent`} />
    </div>
  );
}
