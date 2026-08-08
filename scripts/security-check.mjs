#!/usr/bin/env node
/**
 * PSWD Manager static security gate.
 *
 * Scans `src` for the invariants that must never regress:
 *   - No network calls (fetch, XMLHttpRequest, sendBeacon, WebSocket)
 *   - No logging or debugger statements (secrets must never be logged)
 *   - No insecure randomness (`Math.random`) outside the UI-id allowlist
 *   - No `localStorage` access outside the UI-preferences hook
 *   - No dynamic code evaluation (eval, new Function)
 *
 * Run via `npm run lint:security`. Exits non-zero on any finding so it can
 * be wired into CI. This is a defense-in-depth check, not a substitute for
 * the Vitest suite (which enforces the same rules and the runtime crypto
 * invariants).
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SRC = join(ROOT, 'src');

const MATH_RANDOM_ALLOWLIST = new Set(['src/hooks/useToast.tsx']);
const LOCAL_STORAGE_ALLOWLIST = new Set(['src/hooks/useLocalStorage.ts']);

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...listFiles(full));
    } else if (name.endsWith('.ts') || name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

/** Strip comments so allowlist checks only see real code. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '\n')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

const rules = [
  {
    name: 'network-calls',
    pattern: /\bfetch\s*\(|\bXMLHttpRequest\b|navigator\.sendBeacon|\bWebSocket\b/i,
    message: 'must not make network calls',
  },
  {
    name: 'logging',
    pattern: /console\.(log|info|debug|warn|error)\s*\(|\bdebugger\b/,
    message: 'must not log to the console',
  },
  {
    name: 'dynamic-code',
    pattern: /\beval\s*\(|\bnew\s+Function\s*\(/,
    message: 'must not evaluate dynamic code',
  },
];

const findings = [];

for (const file of listFiles(SRC)) {
  const relativePath = relative(ROOT, file).split('\\').join('/');
  const source = readFileSync(file, 'utf8');
  const code = stripComments(source);

  for (const rule of rules) {
    if (rule.pattern.test(code)) {
      findings.push(`${relativePath}: ${rule.message}`);
    }
  }

  if (!MATH_RANDOM_ALLOWLIST.has(relativePath) && /\bMath\.random\s*\(/.test(code)) {
    findings.push(`${relativePath}: must use crypto.getRandomValues, never Math.random()`);
  }

  if (
    !LOCAL_STORAGE_ALLOWLIST.has(relativePath) &&
    /(?:window\.)?localStorage\s*\./.test(code)
  ) {
    findings.push(
      `${relativePath}: must not access localStorage (vault data lives in IndexedDB)`,
    );
  }
}

if (findings.length > 0) {
  console.error('PSWD Manager security check FAILED:\n');
  for (const finding of findings) {
    console.error(`  - ${finding}`);
  }
  process.exit(1);
}

console.log('PSWD Manager security check passed: no findings in src.');
