/**
 * Local security audit.
 *
 * All analysis runs on decrypted in-memory entries only. Nothing is sent
 * anywhere. Findings always reference the affected entries so users can
 * jump straight to them.
 */

import { analyzePassword } from '@/crypto/strength';
import type { SecurityAuditResult, VaultEntry } from '@/types';

export const DEFAULT_PASSWORD_AGE_DAYS = 90;

function isLogin(entry: VaultEntry): entry is Extract<VaultEntry, { type: 'login' }> {
  return entry.type === 'login';
}

/**
 * Build a security audit from the unlocked entries.
 * `passwordAgeDays` is the threshold after which a password counts as "old".
 */
export function runSecurityAudit(
  entries: VaultEntry[],
  passwordAgeDays: number = DEFAULT_PASSWORD_AGE_DAYS,
): SecurityAuditResult {
  const logins = entries.filter(isLogin);
  const threshold = passwordAgeDays * 86_400_000;

  const missing: VaultEntry[] = [];
  const weak: VaultEntry[] = [];
  const strong: VaultEntry[] = [];
  const old: VaultEntry[] = [];

  const byPassword = new Map<string, VaultEntry[]>();

  for (const entry of logins) {
    const password = entry.password;
    if (!password) {
      missing.push(entry);
      continue;
    }

    const result = analyzePassword(password);
    if (result.label === 'weak') {
      weak.push(entry);
    } else if (result.label === 'strong') {
      strong.push(entry);
    }

    if (Date.now() - entry.updatedAt > threshold) {
      old.push(entry);
    }

    const group = byPassword.get(password);
    if (group) {
      group.push(entry);
    } else {
      byPassword.set(password, [entry]);
    }
  }

  const reused = Array.from(byPassword.entries())
    .filter(([, group]) => group.length > 1)
    .map(([password, group]) => ({ password, entries: group }))
    .sort((a, b) => b.entries.length - a.entries.length);

  const reusedEntries = reused.flatMap((group) => group.entries);

  // An entry counted as reused should not also be double-counted elsewhere;
  // the summary intentionally uses disjoint categories.
  const reusedSet = new Set(reusedEntries.map((e) => e.id));
  const weakOnly = weak.filter((e) => !reusedSet.has(e.id));

  return {
    weak: weakOnly,
    reused,
    old,
    missing,
    strong,
    counts: {
      total: logins.length,
      weak: weakOnly.length,
      reusedGroups: reused.length,
      reused: reusedEntries.length,
      old: old.length,
      missing: missing.length,
      strong: strong.length,
    },
  };
}

/** Summary status used by the dashboard and audit page. */
export function auditStatus(result: SecurityAuditResult): 'ok' | 'warn' | 'alert' {
  if (result.counts.weak > 0 || result.counts.reusedGroups > 0) return 'alert';
  if (result.counts.missing > 0 || result.counts.old > 0) return 'warn';
  return 'ok';
}
