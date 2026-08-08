import { Globe, Star, StickyNote } from 'lucide-react';
import type { VaultEntry } from '@/types';
import { hostFromUrl } from '@/vault/entries';

/** Compact list row for an entry, used on the dashboard and vault list. */
export function EntryRow({
  entry,
  onClick,
  showUpdated,
}: {
  entry: VaultEntry;
  onClick: () => void;
  showUpdated?: boolean;
}) {
  const isLogin = entry.type === 'login';
  const subtitle = isLogin
    ? entry.username || entry.email || hostFromUrl(entry.url) || 'Login'
    : 'Secure note';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-vault-border hover:bg-white/5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-vault-accent/10 text-vault-accent">
        {isLogin ? (
          <Globe className="h-4 w-4" aria-hidden />
        ) : (
          <StickyNote className="h-4 w-4" aria-hidden />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-zinc-100">
          {entry.title}
        </span>
        <span className="block truncate text-xs text-zinc-500">{subtitle}</span>
      </span>
      {isLogin && entry.url && hostFromUrl(entry.url) && (
        <span className="hidden max-w-[160px] truncate rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-medium text-zinc-400 sm:block">
          {hostFromUrl(entry.url)}
        </span>
      )}
      {entry.favorite && (
        <Star
          className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
          aria-label="Favorite"
        />
      )}
      {showUpdated && (
        <span className="shrink-0 text-[11px] tabular-nums text-zinc-600">
          {new Date(entry.updatedAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
          })}
        </span>
      )}
    </button>
  );
}
