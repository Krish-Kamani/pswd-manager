import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createVault as serviceCreateVault,
  deleteEntryRecord,
  deleteVault,
  hasVault,
  persistEntry,
  unlockVault,
  verifyMasterPassword,
  VaultError,
  UnlockError,
  type UnlockedVault,
} from '@/vault/vaultService';
import {
  applyBackup,
  exportBackup,
  serializeBackup,
  type BackupBundle,
} from '@/vault/backup';
import { buildDemoEntries, DEMO_MASTER_PASSWORD } from '@/data/demo';
import { useLocalStorage } from './useLocalStorage';
import { useAutoLock } from './useAutoLock';
import { usePrivacyMode } from './usePrivacyMode';
import { useToast } from './useToast';
import type { DecryptedVault, Preferences, VaultEntry } from '@/types';

const DEFAULT_PREFERENCES: Preferences = {
  theme: 'dark',
  autoLockMinutes: 5,
  privacyMode: false,
  blurOnBlur: false,
  clipboardClearSeconds: 20,
  passwordAgeDays: 90,
  sidebarCollapsed: false,
  generator: {
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: true,
  },
};

function mergePreferences(raw: Partial<Preferences> | null | undefined): Preferences {
  return {
    ...DEFAULT_PREFERENCES,
    ...raw,
    generator: { ...DEFAULT_PREFERENCES.generator, ...(raw?.generator ?? {}) },
  };
}

export type VaultStatus =
  | 'checking'
  | 'no-vault'
  | 'locked'
  | 'unlocked'
  | 'busy';

interface VaultContextValue {
  status: VaultStatus;
  error: string | null;
  session: DecryptedVault | null;
  entries: VaultEntry[];
  preferences: Preferences;
  updatePreferences: (patch: Partial<Preferences>) => void;
  createVault: (password: string, demo?: boolean) => Promise<boolean>;
  unlock: (password: string) => Promise<boolean>;
  lock: (reason?: 'manual' | 'timeout') => void;
  addEntry: (entry: VaultEntry) => Promise<void>;
  updateEntry: (entry: VaultEntry) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  /** Confirm the master password, then serialize an encrypted backup. */
  exportVault: (masterPassword: string) => Promise<string>;
  importAndUnlock: (bundle: BackupBundle, password: string) => Promise<void>;
  wipeAllData: () => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used within a VaultProvider');
  return ctx;
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const { push } = useToast();
  const [rawPrefs, setRawPrefs] = useLocalStorage<Partial<Preferences>>(
    'pswd-manager.preferences',
    {},
  );
  const preferences = useMemo(() => mergePreferences(rawPrefs), [rawPrefs]);

  const [status, setStatus] = useState<VaultStatus>('checking');
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<DecryptedVault | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    hasVault()
      .then((exists) => {
        if (cancelled) return;
        setStatus(exists ? 'locked' : 'no-vault');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('no-vault');
        setError('Storage is not available in this browser.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<Preferences>) => {
      setRawPrefs((prev) => ({ ...prev, ...patch }));
    },
    [setRawPrefs],
  );

  const lock = useCallback((reason: 'manual' | 'timeout' = 'manual') => {
    setSession(null);
    setError(null);
    setStatus('locked');
    if (reason === 'timeout') {
      // No toast: auto-lock should be silent to avoid leaking timing habits.
    }
  }, []);

  useAutoLock(preferences.autoLockMinutes, () => lock('timeout'), status === 'unlocked');
  usePrivacyMode(preferences.privacyMode, preferences.blurOnBlur);

  const applyUnlocked = useCallback((unlocked: UnlockedVault) => {
    setSession({
      key: unlocked.session.key,
      entries: unlocked.entries,
      metadata: unlocked.session.metadata,
      unlockedAt: Date.now(),
    });
    setError(null);
    setStatus('unlocked');
  }, []);

  const createVault = useCallback(
    async (password: string, demo = false) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setStatus('busy');
      try {
        const entries = demo ? buildDemoEntries() : [];
        const unlocked = await serviceCreateVault(password, entries);
        applyUnlocked(unlocked);
        if (demo) {
          push({
            kind: 'info',
            title: 'Demo vault created',
            message: `This vault uses the demo master password "${DEMO_MASTER_PASSWORD}". All credentials are fictional.`,
          });
        } else {
          push({
            kind: 'success',
            title: 'Vault created',
            message: 'Your vault is encrypted and stored locally.',
          });
        }
        return true;
      } catch (err) {
        const message = err instanceof VaultError ? err.message : 'Could not create the vault.';
        setError(message);
        setStatus('no-vault');
        return false;
      } finally {
        busyRef.current = false;
      }
    },
    [applyUnlocked, push],
  );

  const unlock = useCallback(
    async (password: string) => {
      if (busyRef.current) return false;
      busyRef.current = true;
      setStatus('busy');
      setError(null);
      try {
        const unlocked = await unlockVault(password);
        applyUnlocked(unlocked);
        return true;
      } catch (err) {
        setError(err instanceof VaultError ? err.message : 'Unable to unlock vault.');
        setStatus('locked');
        return false;
      } finally {
        busyRef.current = false;
      }
    },
    [applyUnlocked],
  );

  const addEntry = useCallback(
    async (entry: VaultEntry) => {
      if (!session) return;
      await persistEntry(session.key, entry);
      setSession((prev) =>
        prev ? { ...prev, entries: [...prev.entries, entry] } : prev,
      );
    },
    [session],
  );

  const updateEntry = useCallback(
    async (entry: VaultEntry) => {
      if (!session) return;
      const withTimestamp = { ...entry, updatedAt: Date.now() };
      await persistEntry(session.key, withTimestamp);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              entries: prev.entries.map((e) =>
                e.id === withTimestamp.id ? withTimestamp : e,
              ),
            }
          : prev,
      );
    },
    [session],
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      if (!session) return;
      await deleteEntryRecord(id);
      setSession((prev) =>
        prev ? { ...prev, entries: prev.entries.filter((e) => e.id !== id) } : prev,
      );
    },
    [session],
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      if (!session) return;
      const entry = session.entries.find((e) => e.id === id);
      if (!entry) return;
      const updated = { ...entry, favorite: !entry.favorite, updatedAt: Date.now() };
      await persistEntry(session.key, updated);
      setSession((prev) =>
        prev
          ? {
              ...prev,
              entries: prev.entries.map((e) => (e.id === id ? updated : e)),
            }
          : prev,
      );
    },
    [session],
  );

  const importAndUnlock = useCallback(
    async (bundle: BackupBundle, password: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setStatus('busy');
      try {
        await applyBackup(bundle);
        const unlocked = await unlockVault(password);
        applyUnlocked(unlocked);
      } catch (err) {
        setError(
          err instanceof UnlockError
            ? err.message
            : err instanceof VaultError
              ? err.message
              : 'The backup could not be imported.',
        );
        setStatus('locked');
        throw err;
      } finally {
        busyRef.current = false;
      }
    },
    [applyUnlocked],
  );

  const exportVault = useCallback(
    async (masterPassword: string): Promise<string> => {
      const verified = await verifyMasterPassword(masterPassword);
      if (!verified) {
        throw new VaultError(
          'Master password is incorrect. Export is a sensitive action and was not performed.',
        );
      }
      const bundle = await exportBackup();
      return serializeBackup(bundle);
    },
    [],
  );

  const wipeAllData = useCallback(async () => {
    await deleteVault();
    setSession(null);
    setError(null);
    setStatus('no-vault');
  }, []);

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      error,
      session,
      entries: session?.entries ?? [],
      preferences,
      updatePreferences,
      createVault,
      unlock,
      lock,
      addEntry,
      updateEntry,
      deleteEntry,
      toggleFavorite,
      exportVault,
      importAndUnlock,
      wipeAllData,
    }),
    [
      status,
      error,
      session,
      preferences,
      updatePreferences,
      createVault,
      unlock,
      lock,
      addEntry,
      updateEntry,
      deleteEntry,
      toggleFavorite,
      exportVault,
      importAndUnlock,
      wipeAllData,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}
