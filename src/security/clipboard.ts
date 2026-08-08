/**
 * Clipboard handling for sensitive values.
 *
 * Clipboard security depends entirely on the operating system and other
 * applications that may read the clipboard. PSWD Manager:
 *
 * 1. Copies the value with `navigator.clipboard.writeText` when available,
 *    falling back to a hidden textarea + `document.execCommand('copy')`.
 * 2. Shows a confirmation.
 * 3. Best-effort clears the clipboard after a short, configurable delay.
 *
 * The clear step only works while the page still has clipboard write
 * permission and focus; browsers frequently reject programmatic clipboard
 * writes from background tabs, so the value may remain in the system
 * clipboard. This limitation is documented in SECURITY.md.
 */

export type ClipboardCopyResult = { ok: true } | { ok: false; error: string };

function legacyCopy(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

/** Copy `text` to the system clipboard. Never throws. */
export async function copyToClipboard(text: string): Promise<ClipboardCopyResult> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
  } catch {
    // Fall through to the legacy path (e.g. non-secure contexts).
  }
  try {
    if (legacyCopy(text)) return { ok: true };
    return { ok: false, error: 'Clipboard access is not available in this browser.' };
  } catch {
    return { ok: false, error: 'Clipboard access is not available in this browser.' };
  }
}

/** Best-effort clear of the system clipboard after `delayMs`. */
export function scheduleClipboardClear(delayMs: number): void {
  if (delayMs <= 0) return;
  window.setTimeout(() => {
    copyToClipboard('').catch(() => {
      // Best-effort only; the OS may still hold the previous value.
    });
  }, delayMs);
}
