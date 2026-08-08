import { useMemo, useState } from 'react';
import { Globe, KeyRound, Search, ShieldAlert, StickyNote, Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { EntryRow } from '@/components/EntryRow';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { filterEntries, searchEntries, sortEntries, type VaultFilter, type VaultSort } from '@/vault/entries';
import { runSecurityAudit } from '@/vault/audit';
import type { VaultEntry } from '@/types';

const FILTERS: Array<{ id: VaultFilter; label: string; icon: typeof Globe }> = [
  { id: 'all', label: 'All', icon: Globe },
  { id: 'logins', label: 'Logins', icon: KeyRound },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'favorites', label: 'Favorites', icon: Star },
];

const SORTS: Array<{ id: VaultSort; label: string }> = [
  { id: 'name', label: 'Name' },
  { id: 'dateAdded', label: 'Date added' },
  { id: 'lastUpdated', label: 'Last updated' },
];

function filterLabel(filter: VaultFilter): string {
  switch (filter) {
    case 'weak':
      return 'Weak passwords';
    case 'reused':
      return 'Reused passwords';
    case 'recentAdded':
      return 'Recently added';
    case 'recentUpdated':
      return 'Recently updated';
    default:
      return '';
  }
}

export function VaultListPage() {
  const { entries, preferences } = useVault();
  const { route, navigate } = useRouter();
  const filter: VaultFilter = route.name === 'vault' ? route.filter : 'all';
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<VaultSort>('name');

  const audit = useMemo(
    () => runSecurityAudit(entries, preferences.passwordAgeDays),
    [entries, preferences.passwordAgeDays],
  );

  const base = useMemo(() => filterEntries(entries, filter, preferences.passwordAgeDays), [
    entries,
    filter,
    preferences.passwordAgeDays,
  ]);

  const visible = useMemo(() => {
    const searched = query ? searchEntries(base, query) : base;
    return sortEntries(searched, sort);
  }, [base, query, sort]);

  const reusedGroups = useMemo(
    () => (filter === 'reused' ? audit.reused : []),
    [filter, audit.reused],
  );

  const renderEntryList = (list: VaultEntry[]) =>
    list.length === 0 ? null : (
      <ul className="flex flex-col">
        {list.map((entry) => (
          <li key={entry.id}>
            <EntryRow entry={entry} onClick={() => navigate({ name: 'entry', id: entry.id })} />
          </li>
        ))}
      </ul>
    );

  const isEmpty = visible.length === 0 && reusedGroups.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Vault</h1>
          <p className="mt-1 text-sm text-zinc-500">
            {filterLabel(filter) || 'All your encrypted entries'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate({ name: 'new', type: 'secure_note' })}>
            <StickyNote className="h-4 w-4" aria-hidden />
            New Note
          </Button>
          <Button onClick={() => navigate({ name: 'new', type: 'login' })}>
            <KeyRound className="h-4 w-4" aria-hidden />
            New Login
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden />
          <Input
            type="search"
            name="vault-search"
            aria-label="Search vault"
            placeholder="Search titles, usernames, urls, tags..."
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="scrollbar-thin flex gap-1 overflow-x-auto rounded-xl border border-vault-border bg-vault-surface p-1">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => navigate({ name: 'vault', filter: f.id })}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-vault-accent/15 text-vault-accent'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <f.icon className="h-3.5 w-3.5" aria-hidden />
                  {f.label}
                </button>
              );
            })}
          </div>
          <Select
            name="vault-sort"
            aria-label="Sort entries"
            value={sort}
            onChange={(e) => setSort(e.target.value as VaultSort)}
            options={SORTS.map((s) => ({ value: s.id, label: s.label }))}
            className="w-36"
          />
        </div>
      </div>

      <Card>
        <Card.Body className="p-2">
          {isEmpty ? (
            <div className="px-4 py-10">
              <EmptyState
                icon={<ShieldAlert className="h-8 w-8" />}
                title={filter === 'weak' || filter === 'reused' ? 'Nothing to fix' : 'No entries found'}
                message={
                  query
                    ? `No entries match "${query}".`
                    : filter === 'weak' || filter === 'reused'
                      ? 'Your vault is in good shape for this category.'
                      : 'Add your first login or secure note to get started.'
                }
                action={
                  query ? undefined : (
                    <Button onClick={() => navigate({ name: 'new', type: 'login' })}>
                      New Login
                    </Button>
                  )
                }
              />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {renderEntryList(visible)}
              {reusedGroups.length > 0 && (
                <div className="flex flex-col gap-4 border-t border-vault-border pt-4">
                  {reusedGroups.map((group, i) => (
                    <div key={i}>
                      <div className="mb-1 flex items-center gap-2 px-3">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden />
                        <p className="text-xs font-medium text-amber-300">
                          Password used {group.entries.length} times
                        </p>
                      </div>
                      {renderEntryList(group.entries)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card.Body>
      </Card>
    </div>
  );
}
