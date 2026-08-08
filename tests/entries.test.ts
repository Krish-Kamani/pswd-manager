/**
 * Entry helpers and the in-memory security audit.
 */

import { describe, expect, it } from 'vitest';
import {
  generateId,
  createLoginEntry,
  createSecureNoteEntry,
  searchEntries,
  filterEntries,
  sortEntries,
  hostFromUrl,
  isRecentlyUpdated,
  entrySummary,
} from '@/vault/entries';
import { runSecurityAudit, auditStatus } from '@/vault/audit';
import type { VaultEntry } from '@/types';

function syncLogin(id: string, partial: Partial<{ password: string; updatedAt: number; favorite: boolean; title: string }> = {}) {
  const now = Date.now();
  return {
    ...createLoginEntry({
      title: partial.title ?? `Login ${id}`,
      username: `user-${id}`,
      password: partial.password ?? 'A7#kP2$mQ9!vX4',
    }),
    id,
    updatedAt: partial.updatedAt ?? now,
    favorite: partial.favorite ?? false,
  };
}

function syncNote(id: string, title: string, content: string, tags: string[] = []) {
  return { ...createSecureNoteEntry({ title, content, tags }), id };
}

describe('entry factories', () => {
  it('generateId produces unique, hex-shaped, non-sequential ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => generateId()));
    expect(ids.size).toBe(200);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{32}$/);
    }
  });

  it('createLoginEntry fills defaults', () => {
    const entry = createLoginEntry({ title: '  My Bank  ', password: 'x' });
    expect(entry.title).toBe('My Bank');
    expect(entry.username).toBe('');
    expect(entry.tags).toEqual([]);
    expect(entry.customFields).toEqual([]);
    expect(entry.type).toBe('login');
    expect(entry.favorite).toBe(false);
  });

  it('createSecureNoteEntry falls back to a default title', () => {
    const entry = createSecureNoteEntry({ title: '   ', content: 'body' });
    expect(entry.title).toBe('Untitled note');
    expect(entry.type).toBe('secure_note');
  });
});

describe('search and filtering', () => {
  const entries: VaultEntry[] = [
    syncLogin('a', { title: 'GitHub', password: 'password' }),
    syncNote('b', 'Recovery codes', 'first: abc123'),
    syncLogin('c', { title: 'Amazon', password: 'Strong!Pass#1' }),
  ];

  it('matches case-insensitively across title, username, tags', () => {
    expect(searchEntries(entries, 'github').map((e) => e.id)).toEqual(['a']);
    expect(searchEntries(entries, 'RECOVERY').map((e) => e.id)).toEqual(['b']);
    expect(searchEntries(entries, '')).toHaveLength(3);
    expect(searchEntries(entries, 'zzz')).toHaveLength(0);
  });

  it('filters by type, favorites, and audit categories', () => {
    const fav = syncLogin('f', { favorite: true });
    const withFav = [...entries, fav];
    expect(filterEntries(withFav, 'logins').map((e) => e.id)).toEqual(['a', 'c', 'f']);
    expect(filterEntries(withFav, 'notes').map((e) => e.id)).toEqual(['b']);
    expect(filterEntries(withFav, 'favorites').map((e) => e.id)).toEqual(['f']);
    // 'password' is in the common-password list, so it is flagged weak.
    expect(filterEntries(withFav, 'weak').map((e) => e.id)).toEqual(['a']);
  });

  it('sorts by name, date added, and last updated', () => {
    const sortedByName = sortEntries(entries, 'name').map((e) => e.title);
    expect(sortedByName).toEqual(['Amazon', 'GitHub', 'Recovery codes']);
    expect(sortEntries(entries, 'dateAdded').length).toBe(3);
    expect(sortEntries(entries, 'lastUpdated').length).toBe(3);
  });
});

describe('misc entry helpers', () => {
  it('extracts hostnames from urls', () => {
    expect(hostFromUrl('https://github.com/owner/repo')).toBe('github.com');
    expect(hostFromUrl('not-a-url')).toBeNull();
  });

  it('detects recently updated entries', () => {
    const fresh = syncLogin('fresh', { updatedAt: Date.now() - 1_000 });
    const stale = syncLogin('stale', { updatedAt: Date.now() - 10 * 86_400_000 });
    expect(isRecentlyUpdated(fresh, 86_400_000)).toBe(true);
    expect(isRecentlyUpdated(stale, 86_400_000)).toBe(false);
  });

  it('entrySummary never exposes the password or secret content', () => {
    const login = syncLogin('summary', { password: 'TOP-SECRET-ONE' });
    const note = syncNote('n', 'Private note', 'SECRET-BODY-TWO');
    const loginSummary = JSON.stringify(entrySummary(login));
    const noteSummary = JSON.stringify(entrySummary(note));
    expect(loginSummary).not.toContain('TOP-SECRET-ONE');
    expect(noteSummary).not.toContain('SECRET-BODY-TWO');
    expect(entrySummary(login).subtitle).toBe('user-summary');
  });
});

describe('security audit', () => {
  it('classifies weak, missing, strong, and reused passwords', () => {
    const audit = runSecurityAudit(
      [
        syncLogin('weak', { password: '123456' }),
        syncLogin('missing', { password: '' }),
        syncLogin('strong', { password: 'T9#zQ4!wR7$cL2@xK8' }),
        syncLogin('reused-1', { password: 'sharedpass1' }),
        syncLogin('reused-2', { password: 'sharedpass1' }),
      ],
      90,
    );
    expect(audit.weak.map((e) => e.id)).toContain('weak');
    expect(audit.missing.map((e) => e.id)).toEqual(['missing']);
    expect(audit.strong.map((e) => e.id)).toEqual(['strong']);
    expect(audit.counts.reusedGroups).toBe(1);
    expect(audit.reused[0]?.entries.map((e) => e.id).sort()).toEqual(['reused-1', 'reused-2']);
  });

  it('counts passwords older than the threshold as old', () => {
    const now = Date.now();
    const old = syncLogin('old', { updatedAt: now - 200 * 86_400_000 });
    const fresh = syncLogin('fresh');
    const audit = runSecurityAudit([old, fresh], 90);
    expect(audit.old.map((e) => e.id)).toEqual(['old']);
  });

  it('does not double-count reused entries as weak', () => {
    const audit = runSecurityAudit(
      [syncLogin('r1', { password: 'sharedpass1' }), syncLogin('r2', { password: 'sharedpass1' })],
      90,
    );
    expect(audit.weak).toHaveLength(0);
    expect(audit.counts.reused).toBe(2);
  });

  it('derives an overall status', () => {
    expect(auditStatus(runSecurityAudit([]))).toBe('ok');
    expect(
      auditStatus(runSecurityAudit([syncLogin('w', { password: '123456' })])),
    ).toBe('alert');
    expect(
      auditStatus(runSecurityAudit([syncLogin('m', { password: '' })])),
    ).toBe('warn');
  });
});
