import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FileUp, KeyRound, PlayCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/PasswordField';
import { StrengthMeter } from '@/components/ui/StrengthMeter';
import { Dialog } from '@/components/ui/Dialog';
import { Logo } from '@/components/Logo';
import { useVault } from '@/hooks/useVault';
import { useToast } from '@/hooks/useToast';
import { parseBackup, type BackupBundle } from '@/vault/backup';
import { DEMO_MASTER_PASSWORD } from '@/data/demo';
import { MIN_MASTER_PASSWORD_LENGTH } from '@/vault/vaultService';

type Step = 'password' | 'explain' | 'import';

export function FirstLaunchPage() {
  const { createVault, importAndUnlock, status } = useVault();
  const { push } = useToast();

  const [step, setStep] = useState<Step | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [importBundle, setImportBundle] = useState<BackupBundle | null>(null);
  const [importPassword, setImportPassword] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const startCreate = () => {
    setStep('password');
    setPassword('');
    setConfirm('');
    setPasswordError(null);
  };

  const validateAndContinue = () => {
    if (password.length < MIN_MASTER_PASSWORD_LENGTH) {
      setPasswordError(
        `Master password must be at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`,
      );
      return;
    }
    if (password !== confirm) {
      setPasswordError('Passwords do not match.');
      return;
    }
    setPasswordError(null);
    setStep('explain');
  };

  const handleCreate = async () => {
    setBusy(true);
    const ok = await createVault(password, false);
    setBusy(false);
    if (!ok) setStep(null);
  };

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const bundle = parseBackup(text);
      setImportBundle(bundle);
      setImportPassword('');
      setImportError(null);
      setStep('import');
    } catch (err) {
      push({
        kind: 'error',
        title: 'Import failed',
        message: err instanceof Error ? err.message : 'The backup file is invalid.',
      });
    }
  };

  const handleImport = async () => {
    if (!importBundle) return;
    setBusy(true);
    setImportError(null);
    try {
      await importAndUnlock(importBundle, importPassword);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'The backup could not be imported. Check the master password.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setBusy(true);
    await createVault(DEMO_MASTER_PASSWORD, true);
    setBusy(false);
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-vault-bg px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-md text-center"
      >
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">PSWD Manager</h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          Your passwords stay encrypted locally.
          <br />
          <span className="text-zinc-500">
            Credentials never leave this device.
          </span>
        </p>

        <div className="mt-10 flex flex-col gap-3">
          <Button size="lg" onClick={startCreate} className="w-full">
            <KeyRound className="h-5 w-5" aria-hidden />
            Create Vault
          </Button>
          <Button size="lg" variant="secondary" onClick={() => fileRef.current?.click()} className="w-full">
            <FileUp className="h-5 w-5" aria-hidden />
            Import Existing Vault
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Choose a vault backup file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="mt-8">
          <button
            type="button"
            onClick={() => void handleDemo()}
            disabled={busy || status === 'busy'}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Try demo mode (fictional data)
          </button>
        </div>

        <div className="mt-10 flex items-center justify-center gap-2 text-[11px] text-zinc-600">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
          AES-256-GCM &middot; PBKDF2-HMAC-SHA-256 &middot; works offline
        </div>
      </motion.div>

      {/* Create vault: password step */}
      <Dialog
        open={step === 'password'}
        onClose={() => setStep(null)}
        title="Create your master password"
        description="This is the only password that can ever unlock your vault. It is never stored or sent anywhere."
      >
        <div className="flex flex-col gap-4">
          <PasswordField
            name="new-master-password"
            label="Master password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError ?? undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter') validateAndContinue();
            }}
          />
          <StrengthMeter password={password} />
          <PasswordField
            name="confirm-master-password"
            label="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') validateAndContinue();
            }}
          />
          <p className="text-xs leading-relaxed text-zinc-500">
            Use a long, unique passphrase. If you lose it, the encrypted vault
            cannot be recovered by anyone, including us.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setStep(null)}>
              Cancel
            </Button>
            <Button onClick={validateAndContinue}>Continue</Button>
          </div>
        </div>
      </Dialog>

      {/* Create vault: security explanation step */}
      <Dialog
        open={step === 'explain'}
        onClose={() => setStep('password')}
        title="Before we create your vault"
        description="PSWD Manager protects your data with encryption, not with passwords you can reset."
      >
        <ul className="mb-5 space-y-3 text-sm text-zinc-400">
          <li className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
            <span>
              Your master password is run through PBKDF2 and is never stored.
              Your entries are encrypted with AES-256-GCM before they touch
              disk.
            </span>
          </li>
          <li className="flex gap-3">
            <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-vault-accent" aria-hidden />
            <span>
              There is no password reset. If you forget the master password,
              the vault cannot be unlocked. Export an encrypted backup and
              store it somewhere safe.
            </span>
          </li>
        </ul>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setStep('password')}>
            Back
          </Button>
          <Button onClick={() => void handleCreate()} loading={busy}>
            Create Encrypted Vault
          </Button>
        </div>
      </Dialog>

      {/* Import existing vault */}
      <Dialog
        open={step === 'import'}
        onClose={() => {
          setStep(null);
          setImportBundle(null);
        }}
        title="Import existing vault"
        description="Enter the master password this backup was created with. The backup is replaced by this encrypted vault after verification."
      >
        <div className="flex flex-col gap-4">
          <PasswordField
            name="import-master-password"
            label="Master password"
            autoFocus
            value={importPassword}
            onChange={(e) => setImportPassword(e.target.value)}
            error={importError ?? undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && importPassword) void handleImport();
            }}
          />
          <p className="text-xs leading-relaxed text-zinc-500">
            The backup is verified before anything is replaced. If the password
            is wrong, your current vault (if any) stays untouched.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setStep(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => void handleImport()}
              loading={busy}
              disabled={!importPassword}
            >
              Unlock Backup
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
