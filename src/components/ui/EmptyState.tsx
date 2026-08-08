import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon?: ReactNode;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-vault-border px-6 py-16 text-center">
      {icon && <div className="mb-4 text-zinc-600">{icon}</div>}
      <h3 className="text-base font-semibold text-zinc-200">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-zinc-500">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
