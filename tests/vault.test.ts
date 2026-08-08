/**
 * Vault lifecycle and persistence tests.
 *
 * These run against fake-indexeddb, so nothing is written to real browser
 * storage. The vault CRUD flow is tested end to end, failure paths are
 * exercised, and the "no plaintext in IndexedDB" invariant is asserted.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/database/db';
import {
  createVault,
  unlockVault,
  hasVault,
  persistEntry,
  persistEntries,
  deleteEntryRecord,
  deleteVault,
  verifyMasterPassword,
  VaultError,
  UnlockError,
  MIN_MASTER_PASSWORD_LENGTH,
} from '@/vault/vaultService';
import { createLoginEntry, createSecureNoteEntry } from '@/vault/entries';
import { resetVaultDb, sampleLogin, sampleNote } from './helpers';

const MASTER = 'correct horse battery staple';

beforeEach(async () => {
  await resetVaultDb();
});

describe('vault lifecycle', () => {
  it('creates a vault, persists ciphertext, and unlocks with the right password', async () => {
    expect(await hasVault()).toBe(false);

    const created = await createVault(MASTER, [sampleLogin(), sampleNote()]);
    expect(created.entries).toHaveLength(2);
    expect(await hasVault()).toBe(true);

    const unlocked = await unlockVault(MASTER);
    expect(unlocked.entries).toHaveLength(2);
    expect(unlocked.entries.find((e) => e.id === 'entry-login-1')).toMatchObject({
      username: 'krish',
      password: 'sup3r-Secret-Pass!',
    });
  });

  it('persists new and updated entries, then reads them back after unlock', async () => {
    await createVault(MASTER);
    const { session } = await unlockVault(MASTER);

    const login = createLoginEntry({
      title: 'Email',
      username: 'krish',
      password: 'another-secret-42',
    });
    await persistEntry(session.key, login);

    const note = createSecureNoteEntry({ title: 'WiFi', content: 'psk-1234' });
    await persistEntry(session.key, note);

    const updated = { ...login, username: 'krish.k', updatedAt: Date.now() };
    await persistEntry(session.key, updated);

    const reopened = await unlockVault(MASTER);
    const storedLogin = reopened.entries.find((e) => e.id === login.id);
    expect(storedLogin?.username).toBe('krish.k');
    expect(reopened.entries).toHaveLength(2);
  });

  it('persists many entries at once', async () => {
    await createVault(MASTER);
    const { session } = await unlockVault(MASTER);
    await persistEntries(session.key, [sampleLogin(), sampleNote()]);
    const reopened = await unlockVault(MASTER);
    expect(reopened.entries).toHaveLength(2);
  });

  it('deletes an entry record and reflects it after unlock', async () => {
    await createVault(MASTER, [sampleLogin(), sampleNote()]);
    await deleteEntryRecord('entry-login-1');
    const reopened = await unlockVault(MASTER);
    expect(reopened.entries.map((e) => e.id)).toEqual(['entry-note-1']);
  });

  it('deletes the vault entirely', async () => {
    await createVault(MASTER, [sampleLogin()]);
    await deleteVault();
    expect(await hasVault()).toBe(false);
    // The database is recreated on demand by the next operation.
    await createVault(MASTER, [sampleNote()]);
    expect((await unlockVault(MASTER)).entries).toHaveLength(1);
  });

  it('verifyMasterPassword returns true for the correct password', async () => {
    await createVault(MASTER, [sampleLogin()]);
    expect(await verifyMasterPassword(MASTER)).toBe(true);
  });

  it('verifyMasterPassword returns false for a wrong password', async () => {
    await createVault(MASTER, [sampleLogin()]);
    expect(await verifyMasterPassword('wrong-password')).toBe(false);
  });

  it('verifyMasterPassword returns false when no vault exists', async () => {
    expect(await verifyMasterPassword(MASTER)).toBe(false);
  });

  it('rejects creating a second vault on the same device', async () => {
    await createVault(MASTER);
    await expect(createVault('a different master password 1')).rejects.toBeInstanceOf(
      VaultError,
    );
  });

  it('enforces a minimum master password length', async () => {
    await expect(createVault('short')).rejects.toBeInstanceOf(VaultError);
    expect(MIN_MASTER_PASSWORD_LENGTH).toBe(8);
  });

  it('rejects unlocking when no vault exists', async () => {
    await expect(unlockVault(MASTER)).rejects.toBeInstanceOf(VaultError);
  });
});

describe('vault failure paths', () => {
  it('surfaces a wrong password as one generic UnlockError', async () => {
    await createVault(MASTER, [sampleLogin()]);
    const error = await unlockVault('definitely-not-the-password').catch((e) => e);
    expect(error).toBeInstanceOf(UnlockError);
    // The message must not reveal which part failed.
    expect(String(error.message)).toMatch(/password may be incorrect|corrupted/);
  });

  it('surfaces a corrupted wrapped key as the same generic UnlockError', async () => {
    await createVault(MASTER, [sampleLogin()]);
    const meta = (await db.meta.get('main'))!;
    await db.meta.put({
      ...meta,
      metadata: { ...meta.metadata, wrappedKey: 'AAECAwQFBgcICQoLDA0ODw==' },
    });
    const error = await unlockVault(MASTER).catch((e) => e);
    expect(error).toBeInstanceOf(UnlockError);
  });

  it('surfaces a corrupted entry as the same generic UnlockError', async () => {
    await createVault(MASTER, [sampleLogin(), sampleNote()]);
    const records = await db.entries.toArray();
    const victim = records.find((r) => r.id === 'entry-note-1')!;
    await db.entries.put({
      ...victim,
      payload: { ...victim.payload, ciphertext: 'AAECAwQFBgcICQoLDA0ODw==' },
    });
    const error = await unlockVault(MASTER).catch((e) => e);
    expect(error).toBeInstanceOf(UnlockError);
  });

  it('throttles repeated failed unlock attempts with a short cooldown', async () => {
    await createVault(MASTER, [sampleLogin()]);
    for (let i = 0; i < 3; i++) {
      await unlockVault(`wrong-${i}`).catch(() => undefined);
    }
    const error = await unlockVault('wrong-4').catch((e) => e);
    expect(error).toBeInstanceOf(VaultError);
    expect(String(error.message)).toMatch(/try again/i);
  });

  it('verifyMasterPassword stays boolean on corruption, leaking nothing', async () => {
    await createVault(MASTER, [sampleLogin()]);
    const meta = (await db.meta.get('main'))!;
    await db.meta.put({
      ...meta,
      metadata: { ...meta.metadata, wrappedKeyIv: 'AAECAwQFBgcICQoLDA0ODw==' },
    });
    expect(await verifyMasterPassword(MASTER)).toBe(false);
  });
});

describe('no-plaintext invariant', () => {
  it('never persists plaintext entries or the master password to IndexedDB', async () => {
    const secret = 'THIS-IS-THE-SUPER-SECRET-98321';
    const login = createLoginEntry({
      title: 'Bank',
      username: 'krish',
      password: secret,
      notes: 'chase routing 021000021 account 123456789',
    });
    await createVault(MASTER, [login, sampleNote()]);

    const metaRecord = await db.meta.get('main');
    const entryRecords = await db.entries.toArray();
    const serialized = JSON.stringify({ meta: metaRecord, entries: entryRecords });

    expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain(MASTER);
    expect(serialized).not.toContain('chase routing');
    expect(serialized).not.toContain('021000021');
  });

  it('stores only ciphertext payloads, never entry bodies', async () => {
    await createVault(MASTER, [sampleLogin(), sampleNote()]);
    const records = await db.entries.toArray();
    for (const record of records) {
      expect(record.payload.version).toBe(1);
      expect(record.payload.iv.length).toBeGreaterThan(0);
      expect(record.payload.ciphertext.length).toBeGreaterThan(0);
      expect(JSON.stringify(record.payload)).not.toContain('username');
      expect(JSON.stringify(record.payload)).not.toContain('customFields');
      expect(JSON.stringify(record.payload)).not.toContain('Recovery codes');
    }
  });

  it('leaves localStorage untouched for vault data', async () => {
    await createVault(MASTER, [sampleLogin()]);
    expect(window.localStorage.length).toBe(0);
  });
});
