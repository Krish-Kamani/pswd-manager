import { useCallback, useState } from 'react';
import { copyToClipboard, scheduleClipboardClear } from '@/security/clipboard';
import { useToast } from './useToast';

export type CopyTarget = 'username' | 'password' | 'url' | 'text';

/**
 * Clipboard hook with confirmation toasts.
 *
 * When the copied value is a password, the clipboard is cleared after
 * `clearSeconds` when the browser allows it. Clipboard security ultimately
 * depends on the operating system; this is disclosed to the user.
 */
export function useClipboard(clearSeconds = 20) {
  const { push } = useToast();
  const [lastCopied, setLastCopied] = useState<string | null>(null);

  const copy = useCallback(
    async (text: string, target: CopyTarget) => {
      if (!text) {
        push({
          kind: 'info',
          title: 'Nothing to copy',
          message: 'This field is empty.',
        });
        return;
      }
      const result = await copyToClipboard(text);
      if (!result.ok) {
        push({
          kind: 'error',
          title: 'Copy failed',
          message: result.error,
        });
        return;
      }

      const label =
        target === 'username' ? 'Username' : target === 'password' ? 'Password' : target === 'url' ? 'URL' : 'Text';
      push({
        kind: 'success',
        title: `${label} copied`,
        message:
          target === 'password'
            ? `Clipboard cleared after ${clearSeconds}s when the browser allows it. OS clipboard apps may still retain the value.`
            : undefined,
      });
      setLastCopied(text);

      if (target === 'password' && clearSeconds > 0) {
        scheduleClipboardClear(clearSeconds * 1000);
      }
    },
    [clearSeconds, push],
  );

  return { copy, lastCopied };
}
