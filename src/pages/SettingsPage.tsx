import { useState } from 'react';
import { ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useVault } from '@/hooks/useVault';
import { useToast } from '@/hooks/useToast';

const AUTO_LOCK_OPTIONS = [
  { value: '0', label: 'Never' },
  { value: '1', label: '1 minute' },
  { value: '5', label: '5 minutes' },
  { value: '15', label: '15 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '60', label: '60 minutes' },
];

const CLIPBOARD_OPTIONS = [
  { value: '0', label: 'Never clear' },
  { value: '10', label: '10 seconds' },
  { value: '20', label: '20 seconds' },
  { value: '30', label: '30 seconds' },
  { value: '60', label: '60 seconds' },
];

const AGE_OPTIONS = [
  { value: '30', label: '30 days' },
  { value: '60', label: '60 days' },
  { value: '90', label: '90 days' },
  { value: '120', label: '120 days' },
  { value: '180', label: '180 days' },
  { value: '365', label: '1 year' },
];

export function SettingsPage() {
  const { preferences, updatePreferences, wipeAllData } = useVault();
  const { push } = useToast();
  const [confirmWipe, setConfirmWipe] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Preferences are stored locally on this device only.
        </p>
      </header>

      <Card>
        <Card.Header title="Security" />
        <Card.Body className="divide-y divide-vault-border">
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-zinc-200">Auto-lock</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Locks the vault after inactivity or when the tab is hidden.
              </p>
            </div>
            <Select
              name="auto-lock"
              aria-label="Auto-lock timeout"
              value={String(preferences.autoLockMinutes)}
              onChange={(e) => updatePreferences({ autoLockMinutes: Number(e.target.value) })}
              options={AUTO_LOCK_OPTIONS}
              className="w-36"
            />
          </div>

          <Switch
            checked={preferences.privacyMode}
            onChange={(v) => updatePreferences({ privacyMode: v })}
            label="Privacy mode"
            description="Hides sensitive values until explicitly revealed."
          />

          <Switch
            checked={preferences.blurOnBlur}
            onChange={(v) => updatePreferences({ blurOnBlur: v })}
            label="Blur app when it loses focus"
            description="Blurs the whole window when you switch away from PSWD Manager."
          />

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-zinc-200">Clear clipboard</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Copies a password and clears it after this delay, when the browser allows.
              </p>
            </div>
            <Select
              name="clipboard-clear"
              aria-label="Clipboard clear delay"
              value={String(preferences.clipboardClearSeconds)}
              onChange={(e) =>
                updatePreferences({ clipboardClearSeconds: Number(e.target.value) })
              }
              options={CLIPBOARD_OPTIONS}
              className="w-36"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-zinc-200">Password age threshold</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                After how many days the audit flags a password as old.
              </p>
            </div>
            <Select
              name="password-age"
              aria-label="Password age threshold"
              value={String(preferences.passwordAgeDays)}
              onChange={(e) => updatePreferences({ passwordAgeDays: Number(e.target.value) })}
              options={AGE_OPTIONS}
              className="w-36"
            />
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header title="About PSWD Manager" subtitle="Local-first, end-to-end encrypted." />
        <Card.Body className="flex flex-col gap-3 text-sm text-zinc-400">
          <p className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
            <span>
              Entries are encrypted with AES-256-GCM before touching disk. The master password
              is stretched with PBKDF2-HMAC-SHA-256 (600,000 iterations) and never stored.
            </span>
          </p>
          <p className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
            <span>
              No app is unhackable. PSWD Manager is open source and should be independently
              reviewed before storing real sensitive credentials.
            </span>
          </p>
          <p className="mt-2 text-xs text-zinc-600">
            Vault format v1 &middot; works fully offline &middot; no accounts, no telemetry, no
            servers.
          </p>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header
          title="Danger zone"
          subtitle="Permanent, local, and irreversible."
        />
        <Card.Body className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-rose-300">Delete all vault data</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Permanently deletes the vault and every encrypted entry on this device. Export a
                backup first.
              </p>
            </div>
            <Button variant="danger" onClick={() => setConfirmWipe(true)}>
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete vault
            </Button>
          </div>
        </Card.Body>
      </Card>

      <ConfirmDialog
        open={confirmWipe}
        onClose={() => setConfirmWipe(false)}
        onConfirm={async () => {
          await wipeAllData();
          setConfirmWipe(false);
          push({
            kind: 'info',
            title: 'Vault deleted',
            message: 'All encrypted data was removed from this device.',
          });
        }}
        title="Delete the entire vault?"
        description="This permanently removes the vault and all encrypted entries from this device. There is no undo."
        confirmLabel="Delete everything"
        danger
        requireTypedConfirmation="DELETE"
      />
    </div>
  );
}
