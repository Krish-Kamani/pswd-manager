/**
 * Encrypted backup export/import tests.
 *
 * A backup must never contain plaintext: only ciphertext travels on disk.
 * Import validates aggressively and fails with user-safe errors.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { createVault, unlockVault } from '@/vault/vaultService';
import {
  exportBackup,
  parseBackup,
  applyBackup,
  serializeBackup,
  BackupError,
  type BackupBundle,
} from '@/vault/backup';
import { resetVaultDb, sampleLogin, sampleNote } from './helpers';

const MASTER = 'backup master password 123';

beforeEach(async () => {
  await resetVaultDb();
});

describe('backup export', () => {
  it('exports a bundle with ciphertext-only entries', async () => {
    const secret = 'backup-SECRET-5544';
    await createVault(MASTER, [
      sampleLogin({ password: secret }),
      sampleNote(),
    ]);
    const bundle = await exportBackup();
    const serialized = serializeBackup(bundle);

    expect(bundle.format).toBe('pswd-manager-backup');
    expect(bundle.app).toBe('PSWD Manager');
    expect(bundle.version).toBe(1);
    expect(bundle.entries).toHaveLength(2);

    // The plaintext secret must never appear anywhere in the export.
    expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain(MASTER);
    expect(serialized).not.toContain('krish@example.com');
    expect(serialized).not.toContain('Recovery codes');
  });

  it('throws when there is no vault to export', async () => {
    await expect(exportBackup()).rejects.toBeInstanceOf(BackupError);
  });
});

describe('backup parsing and validation', () => {
  it('round-trips a serialized bundle through parseBackup', async () => {
    await createVault(MASTER, [sampleLogin(), sampleNote()]);
    const bundle = await exportBackup();
    const parsed = parseBackup(serializeBackup(bundle));
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.metadata.kdf.name).toBe('PBKDF2-SHA256');
    expect(parsed.metadata.kdf.hash).toBe('SHA-256');
  });

  it('rejects invalid JSON', () => {
    expect(() => parseBackup('{ not json')).toThrow(BackupError);
  });

  it('rejects a non-object root', () => {
    expect(() => parseBackup('42')).toThrow(BackupError);
  });

  it('rejects files that are not PSWD Manager backups', () => {
    expect(() => parseBackup(JSON.stringify({ format: 'other' }))).toThrow(BackupError);
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'pswd-manager-backup',
          app: 'OtherApp',
          version: 1,
          metadata: {},
          entries: [],
        }),
      ),
    ).toThrow(BackupError);
  });

  it('rejects unsupported format versions', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'pswd-manager-backup',
          app: 'PSWD Manager',
          version: 999,
          metadata: {},
          entries: [],
        }),
      ),
    ).toThrow(/version/i);
  });

  it('rejects missing or invalid metadata', () => {
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'pswd-manager-backup',
          app: 'PSWD Manager',
          version: 1,
          entries: [],
        }),
      ),
    ).toThrow(BackupError);

    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'pswd-manager-backup',
          app: 'PSWD Manager',
          version: 1,
          metadata: { version: 1, kdf: { name: 'not-pbkdf2' } },
          entries: [],
        }),
      ),
    ).toThrow(/KDF/i);
  });

  it('rejects duplicate entry ids', () => {
    const entry = { id: 'dup', payload: { version: 1, iv: 'aGVsbG8=', ciphertext: 'YQ==' } };
    expect(() =>
      parseBackup(
        JSON.stringify({
          format: 'pswd-manager-backup',
          app: 'PSWD Manager',
          version: 1,
          metadata: {
            version: 1,
            wrappedKey: 'YQ==',
            wrappedKeyIv: 'YQ==',
            kdf: {
              name: 'PBKDF2-SHA256',
              iterations: 600000,
              salt: 'c2FsdC1zYWx0LXNhbHQtc2FsdA==',
              hash: 'SHA-256',
            },
          },
          entries: [entry, entry],
        }),
      ),
    ).toThrow(/duplicate/i);
  });

  it('rejects entries with invalid ids or payloads', () => {
    const base = {
      format: 'pswd-manager-backup',
      app: 'PSWD Manager',
      version: 1,
      metadata: {
        version: 1,
        wrappedKey: 'YQ==',
        wrappedKeyIv: 'YQ==',
        kdf: {
          name: 'PBKDF2-SHA256',
          iterations: 600000,
          salt: 'c2FsdC1zYWx0LXNhbHQtc2FsdA==',
          hash: 'SHA-256',
        },
      },
      entries: [{ id: '', payload: { version: 1, iv: 'aGVsbG8=', ciphertext: 'YQ==' } }],
    };
    expect(() => parseBackup(JSON.stringify(base))).toThrow(BackupError);

    base.entries = [{ id: 'ok', payload: { version: 1, iv: '', ciphertext: 'YQ==' } }];
    expect(() => parseBackup(JSON.stringify(base))).toThrow(BackupError);

    base.entries = [{ id: 'ok', payload: { version: 5, iv: 'aGVsbG8=', ciphertext: 'YQ==' } }];
    expect(() => parseBackup(JSON.stringify(base))).toThrow(/version/i);
  });
});

describe('backup import', () => {
  it('restores a full vault from a backup on a fresh device', async () => {
    await createVault(MASTER, [sampleLogin(), sampleNote()]);
    const bundle = await exportBackup();

    // Simulate a new device: wipe the database.
    await resetVaultDb();
    expect(await unlockVault(MASTER).then(() => false).catch(() => true)).toBe(true);

    await applyBackup(bundle);
    const restored = await unlockVault(MASTER);
    expect(restored.entries).toHaveLength(2);
    expect(restored.entries.find((e) => e.id === 'entry-login-1')?.password).toBe(
      'sup3r-Secret-Pass!',
    );
    expect(restored.session.metadata.kdf).toEqual(bundle.metadata.kdf);
  });

  it('rejects a backup whose password cannot open the wrapped key', async () => {
    await createVault(MASTER, [sampleLogin()]);
    const bundle = await exportBackup();
    await resetVaultDb();
    await applyBackup(bundle);
    await expect(unlockVault('some other master password 99')).rejects.toThrow();
  });

  it('writes garbage ciphertext but the wrong key never opens it', async () => {
    // Validation happens in parseBackup before applyBackup in the app flow.
    // Here we confirm the defensive layer underneath: a bundle whose wrapped
    // key is garbage still cannot be unlocked.
    const bogus = {
      format: 'pswd-manager-backup',
      app: 'PSWD Manager',
      version: 1,
      exportedAt: Date.now(),
      metadata: {
        version: 1,
        wrappedKey: 'YQ==',
        wrappedKeyIv: 'YQ==',
        kdf: {
          name: 'PBKDF2-SHA256',
          iterations: 600000,
          salt: 'c2FsdC1zYWx0LXNhbHQtc2FsdA==',
          hash: 'SHA-256',
        },
      },
      entries: [
        { id: 'x', payload: { version: 1, iv: 'aGVsbG8=', ciphertext: 'bm90LXZhbGlk' } },
      ],
    } as unknown as BackupBundle;

    await expect(applyBackup(bogus)).resolves.toBeUndefined();
    await expect(unlockVault('some other master password 99')).rejects.toThrow();
  });
});
