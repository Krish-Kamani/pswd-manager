import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { EntryRow } from '@/components/EntryRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { runSecurityAudit, auditStatus } from '@/vault/audit';

const AGE_OPTIONS = [30, 60, 90, 120, 180, 365];

export function AuditPage() {
  const { entries, preferences, updatePreferences } = useVault();
  const { navigate } = useRouter();

  const audit = useMemo(
    () => runSecurityAudit(entries, preferences.passwordAgeDays),
    [entries, preferences.passwordAgeDays],
  );
  const status = auditStatus(audit);
  const counts = audit.counts;

  const banner = {
    ok: {
      icon: ShieldCheck,
      title: 'Vault looks healthy',
      description: `No weak or reused passwords found across ${counts.total} logins.`,
      className: 'border-vault-accent/20 bg-vault-accent/5 text-vault-accent',
    },
    warn: {
      icon: Clock,
      title: 'A few things to review',
      description:
        'Some logins are missing passwords or due for rotation. Check the categories below.',
      className: 'border-amber-400/20 bg-amber-400/5 text-amber-400',
    },
    alert: {
      icon: ShieldAlert,
      title: 'Action needed',
      description:
        'Weak or reused passwords are the top way accounts get compromised. Update them soon.',
      className: 'border-rose-400/20 bg-rose-400/5 text-rose-400',
    },
  }[status];

  const section = (
    Icon: typeof AlertTriangle,
    title: string,
    description: string,
    list: ReturnType<typeof runSecurityAudit>['weak'],
    empty: string,
    tone: 'warn' | 'alert' | 'ok' = 'warn',
  ) => {
    const toneClass =
      tone === 'alert' ? 'text-rose-400' : tone === 'ok' ? 'text-vault-accent' : 'text-amber-400';
    return (
      <Card>
        <Card.Header
          title={
            <span className="flex items-center gap-2">
              <Icon className={`h-4 w-4 ${toneClass}`} aria-hidden />
              {title}
              <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-xs tabular-nums text-zinc-400">
                {list.length}
              </span>
            </span>
          }
          subtitle={description}
        />
        <Card.Body className="p-2">
          {list.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-4 text-sm text-zinc-500">
              <CheckCircle2 className="h-4 w-4 text-vault-accent" aria-hidden />
              {empty}
            </div>
          ) : (
            <ul className="flex flex-col">
              {list.map((entry) => (
                <li key={entry.id}>
                  <EntryRow
                    entry={entry}
                    onClick={() => navigate({ name: 'entry', id: entry.id })}
                  />
                </li>
              ))}
            </ul>
          )}
        </Card.Body>
      </Card>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Security audit
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          All analysis runs locally on decrypted data. Findings never leave this device.
        </p>
      </header>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`flex items-start gap-3 rounded-2xl border px-4 py-4 ${banner.className}`}
        role="status"
      >
        <banner.icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold">{banner.title}</p>
          <p className="mt-0.5 text-sm opacity-90">{banner.description}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs font-medium">
            <span>{counts.weak} weak</span>
            <span>{counts.reusedGroups} reused groups</span>
            <span>{counts.old} old</span>
            <span>{counts.missing} missing</span>
            <span>{counts.strong} strong</span>
          </div>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs text-zinc-300">
          Password age
          <Select
            name="audit-password-age"
            aria-label="Password age threshold in days"
            value={preferences.passwordAgeDays}
            onChange={(e) => updatePreferences({ passwordAgeDays: Number(e.target.value) })}
            options={AGE_OPTIONS.map((days) => ({ value: String(days), label: `${days}d` }))}
            className="w-24"
          />
        </label>
      </motion.div>

      <div className="flex flex-col gap-4">
        {section(
          AlertTriangle,
          'Weak passwords',
          'Short, predictable, or commonly used passwords.',
          audit.weak,
          'No weak passwords found.',
          'alert',
        )}
        {audit.reused.length > 0 && (
          <Card>
            <Card.Header
              title={
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-400" aria-hidden />
                  Reused passwords
                  <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-xs tabular-nums text-zinc-400">
                    {audit.reused.length}
                  </span>
                </span>
              }
              subtitle="The same password protects more than one account."
            />
            <Card.Body className="p-2">
              <ul className="flex flex-col gap-4">
                {audit.reused.map((group, i) => (
                  <li key={i} className="rounded-xl border border-vault-border p-2">
                    <div className="flex items-center justify-between gap-2 px-2 pb-1 pt-1">
                      <p className="text-xs text-zinc-400">
                        Password used <span className="font-semibold text-zinc-200">{group.entries.length}</span> times
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          navigate({ name: 'vault', filter: 'reused' })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-vault-accent hover:underline"
                      >
                        Fix all <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                    <ul className="flex flex-col">
                      {group.entries.map((entry) => (
                        <li key={entry.id}>
                          <EntryRow
                            entry={entry}
                            onClick={() => navigate({ name: 'entry', id: entry.id })}
                          />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </Card.Body>
          </Card>
        )}
        {section(
          Clock,
          'Old passwords',
          `Not updated in over ${preferences.passwordAgeDays} days. Rotating reduces exposure.`,
          audit.old,
          'No old passwords.',
        )}
        {section(
          ShieldAlert,
          'Missing passwords',
          'Logins without a stored password.',
          audit.missing,
          'No missing passwords.',
        )}
        {section(
          ShieldCheck,
          'Strong passwords',
          'Passwords that score well locally.',
          audit.strong,
          'No logins to report.',
          'ok',
        )}
      </div>

      {entries.length === 0 && (
        <EmptyState
          icon={<ShieldCheck className="h-8 w-8" />}
          title="Nothing to audit yet"
          message="Add logins to your vault and the audit will analyze them here."
        />
      )}
    </div>
  );
}
