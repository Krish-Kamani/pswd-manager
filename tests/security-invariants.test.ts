/**
 * Security invariants enforced at the source level.
 *
 * These tests scan the `src` tree and fail the build if PSWD Manager ever
 * regresses into using insecure randomness, network calls, logging secrets,
 * or storing vault data in localStorage.
 */

import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '..', 'src');

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...listSourceFiles(full));
    } else if (name.endsWith('.ts') || name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

const files = listSourceFiles(SRC);

function readAll(): Map<string, string> {
  return new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
}

/** Files allowed to use Math.random(): only non-security UI ids. */
const MATH_RANDOM_ALLOWLIST = new Set(['hooks/useToast.tsx']);

/** Files allowed to touch localStorage: harmless UI preferences only. */
const LOCAL_STORAGE_ALLOWLIST = new Set(['hooks/useLocalStorage.ts']);

/** Remove comments so allowlist checks only see real code. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '\n')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function relativePath(file: string): string {
  return file.slice(SRC.length + 1).replace(/\\/g, '/');
}

describe('no plaintext or secrets ever leave the device', () => {
  it('contains no network calls in src', () => {
    const sources = readAll();
    const patterns = [
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /navigator\.sendBeacon/,
      /\bWebSocket\b/,
      /\beventSource\s*\(/i,
    ];
    for (const [file, source] of sources) {
      for (const pattern of patterns) {
        expect(source, `${file} must not contain ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('never logs anything from src', () => {
    const sources = readAll();
    const patterns = [/console\.(log|info|debug|warn|error)\s*\(/, /\bdebugger\b/];
    for (const [file, source] of sources) {
      for (const pattern of patterns) {
        expect(source, `${file} must not contain ${pattern}`).not.toMatch(pattern);
      }
    }
  });

  it('never uses insecure random generation outside the UI-id allowlist', () => {
    const sources = readAll();
    for (const [file, source] of sources) {
      const relative = relativePath(file);
      if (MATH_RANDOM_ALLOWLIST.has(relative)) continue;
      expect(
        stripComments(source),
        `${relative} must use crypto.getRandomValues, never Math.random()`,
      ).not.toMatch(/\bMath\.random\s*\(/);
    }
  });

  it('uses the CSPRNG in the crypto module', () => {
    const random = readFileSync(join(SRC, 'crypto', 'random.ts'), 'utf8');
    expect(random).toMatch(/crypto\.getRandomValues/);
  });

  it('only touches localStorage from the UI-preferences hook', () => {
    const sources = readAll();
    for (const [file, source] of sources) {
      const relative = relativePath(file);
      if (LOCAL_STORAGE_ALLOWLIST.has(relative)) continue;
      expect(
        stripComments(source),
        `${relative} must not read or write localStorage (vault data lives in IndexedDB)`,
      ).not.toMatch(/(?:window\.)?localStorage\s*\./);
    }
  });

  it('never evaluates dynamic code', () => {
    const sources = readAll();
    for (const [file, source] of sources) {
      expect(source, `${file} must not use eval or new Function`).not.toMatch(
        /\beval\s*\(|\bnew\s+Function\s*\(/,
      );
    }
  });

  it('has no commented-out secrets or placeholder credentials', () => {
    const sources = readAll();
    for (const [file, source] of sources) {
      expect(source, `${file} must not contain leaked test credentials`).not.toMatch(
        /password\s*[:=]\s*['"]password['"]/i,
      );
    }
  });
});
