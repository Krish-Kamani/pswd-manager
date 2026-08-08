import { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PasswordField } from '@/components/ui/PasswordField';
import { Logo } from '@/components/Logo';
import { useVault } from '@/hooks/useVault';

export function UnlockPage() {
  const { unlock, error } = useVault();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!password || busy) return;
    setBusy(true);
    const ok = await unlock(password);
    setBusy(false);
    if (ok) setPassword('');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-vault-bg px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-sm"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size="lg" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-zinc-500">Unlock PSWD Manager to view your entries.</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className="flex flex-col gap-4"
        >
          <PasswordField
            name="unlock-password"
            label="Master password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-3 text-sm text-red-300"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" size="lg" loading={busy} disabled={!password} className="w-full">
            <Lock className="h-5 w-5" aria-hidden />
            Unlock Vault
          </Button>
        </form>

        <p className="mt-6 text-center text-xs leading-relaxed text-zinc-600">
          Forgot your master password? There is no reset path by design. The
          encrypted vault cannot be recovered without it, which is what keeps
          your data unreadable to everyone else.
        </p>
      </motion.div>
    </div>
  );
}
