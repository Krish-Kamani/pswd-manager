import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Dices,
  Globe,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Star,
  StickyNote,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { EntryRow } from '@/components/EntryRow';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { runSecurityAudit, auditStatus } from '@/vault/audit';
import { sortEntries } from '@/vault/entries';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function StatCard({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Globe;
  label: string;
  value: number | string;
  onClick?: () => void;
}) {
  const content = (
    <div className="flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-zinc-300">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="text-xl font-bold tabular-nums text-white">{value}</p>
        <p className="text-xs text-zinc-500">{label}</p>
      </div>
    </div>
  );
  if (!onClick) {
    return <Card.Body className="py-4">{content}</Card.Body>;
  }
  return (
    <button type="button" onClick={onClick} className="block w-full text-left">
      <Card.Body className="py-4 transition-colors hover:border-vault-accent/30">
        {content}
      </Card.Body>
    </button>
  );
}

export function DashboardPage() {
  const { entries, preferences } = useVault();
  const { navigate } = useRouter();

  const audit = useMemo(
    () => runSecurityAudit(entries, preferences.passwordAgeDays),
    [entries, preferences.passwordAgeDays],
  );
  const status = auditStatus(audit);

  const recent = useMemo(() => {
    const sorted = sortEntries(entries, 'lastUpdated');
    return sorted.slice(0, 8);
  }, [entries]);

  const counts = useMemo(() => {
    let logins = 0;
    let notes = 0;
    let favorites = 0;
    for (const entry of entries) {
      if (entry.type === 'login') logins += 1;
      else notes += 1;
      if (entry.favorite) favorites += 1;
    }
    return { logins, notes, favorites, total: entries.length };
  }, [entries]);

  const openEntry = (id: string) => navigate({ name: 'entry', id });

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-zinc-500">{greeting()},</p>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Your vault
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Everything is encrypted and stored locally on this device.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate({ name: 'generator' })}>
            <Dices className="h-4 w-4" aria-hidden />
            Generate
          </Button>
          <Button onClick={() => navigate({ name: 'new', type: 'login' })}>
            <KeyRound className="h-4 w-4" aria-hidden />
            New Login
          </Button>
          <Button variant="secondary" onClick={() => navigate({ name: 'new', type: 'secure_note' })}>
            <StickyNote className="h-4 w-4" aria-hidden />
            New Note
          </Button>
        </div>
      </header>

      <section aria-label="Overview" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Globe} label="Logins" value={counts.logins} onClick={() => navigate({ name: 'vault', filter: 'logins' })} />
        <StatCard icon={StickyNote} label="Secure notes" value={counts.notes} onClick={() => navigate({ name: 'vault', filter: 'notes' })} />
        <StatCard icon={Star} label="Favorites" value={counts.favorites} onClick={() => navigate({ name: 'vault', filter: 'favorites' })} />
        <StatCard
          icon={status === 'ok' ? ShieldCheck : ShieldAlert}
          label="Security"
          value={status === 'ok' ? 'Healthy' : status === 'warn' ? 'Needs attention' : 'At risk'}
        />
      </section>

      <section aria-label="Security status">
        <Card>
          <Card.Header
            title="Security status"
            action={
              <button
                type="button"
                onClick={() => navigate({ name: 'audit' })}
                className="inline-flex items-center gap-1 text-xs font-medium text-vault-accent hover:underline"
              >
                View audit <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            }
          />
          <Card.Body>
            {audit.counts.total === 0 ? (
              <p className="text-sm text-zinc-500">
                Add a login to start tracking password health.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-lg font-bold tabular-nums text-zinc-100">{audit.counts.total}</p>
                  <p className="text-xs text-zinc-500">Logins analyzed</p>
                </div>
                <div className={audit.counts.weak > 0 ? 'text-red-400' : ''}>
                  <p className="text-lg font-bold tabular-nums">{audit.counts.weak}</p>
                  <p className="text-xs text-zinc-500">Weak passwords</p>
                </div>
                <div className={audit.counts.reusedGroups > 0 ? 'text-amber-400' : ''}>
                  <p className="text-lg font-bold tabular-nums">{audit.counts.reusedGroups}</p>
                  <p className="text-xs text-zinc-500">Reused groups</p>
                </div>
                <div className={audit.counts.old > 0 ? 'text-amber-400' : ''}>
                  <p className="text-lg font-bold tabular-nums">{audit.counts.old}</p>
                  <p className="text-xs text-zinc-500">Older than {preferences.passwordAgeDays} days</p>
                </div>
              </div>
            )}
          </Card.Body>
        </Card>
      </section>

      <section aria-label="Recent items">
        <Card>
          <Card.Header
            title="Recently updated"
            action={
              <button
                type="button"
                onClick={() => navigate({ name: 'vault', filter: 'all' })}
                className="inline-flex items-center gap-1 text-xs font-medium text-vault-accent hover:underline"
              >
                View all <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
            }
          />
          <Card.Body className="p-2">
            {recent.length === 0 ? (
              <EmptyState
                icon={<AlertTriangle className="h-8 w-8" />}
                title="Your vault is empty"
                message="Create your first login or secure note to get started."
                action={
                  <Button onClick={() => navigate({ name: 'new', type: 'login' })}>
                    New Login
                  </Button>
                }
              />
            ) : (
              <ul className="flex flex-col">
                {recent.map((entry) => (
                  <li key={entry.id}>
                    <EntryRow
                      entry={entry}
                      showUpdated
                      onClick={() => openEntry(entry.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>
      </section>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="text-center text-[11px] text-zinc-700"
      >
        PSWD Manager encrypts with AES-256-GCM. No server. No telemetry.
      </motion.p>
    </div>
  );
}
