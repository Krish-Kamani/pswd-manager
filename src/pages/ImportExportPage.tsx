import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileUp,
  Lock,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { PasswordField } from '@/components/ui/PasswordField';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { useToast } from '@/hooks/useToast';
import { parseBackup, type BackupBundle } from '@/vault/backup';

type Tab = 'export' | 'import';

function downloadJson(json: string, filename: string) {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function backupFilename(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `pswd-manager-backup-${stamp}.json`;
}

export function ImportExportPage({ tab }: { tab?: Tab }) {
  const { exportVault, importAndUnlock } = useVault();
  const { navigate } = useRouter();
  const { push } = useToast();

  const activeTab: Tab = tab === 'import' ? 'import' : 'export';
  const setTab = (next: Tab) => navigate({ name: 'import-export', tab: next });

  const [confirmExport, setConfirmExport] = useState(false);
  const [exportPassword, setExportPassword] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [pendingImport, setPendingImport] = useState<BackupBundle | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const json = await exportVault(exportPassword);
      downloadJson(json, backupFilename());
      setConfirmExport(false);
      setExportPassword('');
      push({
        kind: 'success',
        title: 'Backup downloaded',
        message: 'The backup is encrypted and can only be opened with your master password.',
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Export failed. Please try again.',
      );
    } finally {
      setExporting(false);
    }
  };

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const bundle = parseBackup(text);
      setPendingImport(bundle);
      setImportPassword('');
      setImportError(null);
    } catch (err) {
      push({
        kind: 'error',
        title: 'Import failed',
        message: err instanceof Error ? err.message : 'The backup file is invalid.',
      });
    }
  };

  const handleImport = async () => {
    if (!pendingImport) return;
    setImporting(true);
    setImportError(null);
    try {
      await importAndUnlock(pendingImport, importPassword);
      setPendingImport(null);
      setImportPassword('');
      push({
        kind: 'success',
        title: 'Vault imported',
        message: 'The backup was verified and replaced your current vault.',
      });
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'The backup could not be imported. Check the master password.',
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Import &amp; export
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Backups are always encrypted. Plaintext is never exported.
        </p>
      </header>

      <div className="flex w-fit gap-1 rounded-xl border border-vault-border bg-vault-surface p-1">
        {(
          [
            { id: 'export', label: 'Export backup', icon: Download },
            { id: 'import', label: 'Import backup', icon: Upload },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={activeTab === t.id ? 'page' : undefined}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              activeTab === t.id
                ? 'bg-vault-accent/15 text-vault-accent'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <t.icon className="h-4 w-4" aria-hidden />
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'export' ? (
        <Card>
          <Card.Header
            title="Encrypted export"
            subtitle="Download the entire vault as an encrypted backup file."
          />
          <Card.Body className="flex flex-col gap-4">
            <ul className="space-y-2 text-sm text-zinc-400">
              <li className="flex gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
                <span>
                  The file contains ciphertext only. It opens with your master password and
                  nothing else.
                </span>
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
                <span>
                  Store it somewhere safe (another disk, a USB drive, or encrypted cloud
                  storage).
                </span>
              </li>
              <li className="flex gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
                <span>
                  You will be asked to re-enter your master password to confirm this sensitive
                  action.
                </span>
              </li>
            </ul>
            <div className="flex justify-end">
              <Button onClick={() => setConfirmExport(true)}>
                <Download className="h-4 w-4" aria-hidden />
                Export backup
              </Button>
            </div>
          </Card.Body>
        </Card>
      ) : (
        <Card>
          <Card.Header
            title="Import a backup"
            subtitle="Restore a vault from an encrypted backup file."
          />
          <Card.Body className="flex flex-col gap-4">
            <ul className="space-y-2 text-sm text-zinc-400">
              <li className="flex gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
                <span>
                  Importing replaces the current vault on this device. The file is validated
                  before anything is touched.
                </span>
              </li>
              <li className="flex gap-2.5">
                <FileUp className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
                <span>
                  Choose a <code className="rounded bg-white/5 px-1">.json</code> file that was
                  exported by PSWD Manager.
                </span>
              </li>
            </ul>
            <div className="flex justify-end">
              <Button onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden />
                Choose backup file
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                aria-label="Choose a backup file to import"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
            </div>
          </Card.Body>
        </Card>
      )}

      {/* Export confirmation */}
      <Dialog
        open={confirmExport}
        onClose={() => {
          setConfirmExport(false);
          setExportError(null);
          setExportPassword('');
        }}
        title="Confirm to export"
        description="Re-enter your master password. The backup is encrypted and can only be restored with it."
      >
        <div className="flex flex-col gap-4">
          <PasswordField
            name="export-confirm-password"
            label="Master password"
            autoFocus
            value={exportPassword}
            onChange={(e) => setExportPassword(e.target.value)}
            error={exportError ?? undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && exportPassword) void handleExport();
            }}
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmExport(false);
                setExportError(null);
                setExportPassword('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleExport()}
              loading={exporting}
              disabled={!exportPassword}
            >
              Download encrypted backup
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Import confirmation */}
      <Dialog
        open={pendingImport !== null}
        onClose={() => {
          setPendingImport(null);
          setImportError(null);
          setImportPassword('');
        }}
        title="Import this backup?"
        description="Enter the master password for this backup. After verification it replaces the current vault on this device."
      >
        {pendingImport && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-vault-border bg-vault-bg/60 px-4 py-3 text-sm text-zinc-400">
              <p className="font-medium text-zinc-200">Backup details</p>
              <p className="mt-1">
                {pendingImport.entries.length} encrypted entries &middot; created{' '}
                {new Date(pendingImport.exportedAt).toLocaleDateString()} &middot; format v
                {pendingImport.version}
              </p>
            </div>
            <PasswordField
              name="import-confirm-password"
              label="Master password"
              autoFocus
              value={importPassword}
              onChange={(e) => setImportPassword(e.target.value)}
              error={importError ?? undefined}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && importPassword) void handleImport();
              }}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => {
                  setPendingImport(null);
                  setImportError(null);
                  setImportPassword('');
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleImport()}
                loading={importing}
                disabled={!importPassword}
              >
                Verify and import
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
