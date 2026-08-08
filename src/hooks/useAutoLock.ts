import { useEffect, useRef } from 'react';

/**
 * Auto-lock with idle detection.
 *
 * - An inactivity timer (reset by keyboard/pointer events) locks after
 *   `timeoutMinutes` when the timeout is not "never".
 * - When the tab is hidden, the hidden timestamp is recorded; on return,
 *   the vault locks if the hidden period exceeded the timeout.
 *
 * The callback is invoked only when the vault should lock, so callers can
 * clear decrypted state exactly once.
 */
export function useAutoLock(
  timeoutMinutes: number,
  onLock: () => void,
  active: boolean,
): void {
  const onLockRef = useRef(onLock);
  onLockRef.current = onLock;
  const hiddenSinceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || timeoutMinutes <= 0) return;
    const timeoutMs = timeoutMinutes * 60_000;

    let timer = window.setTimeout(() => onLockRef.current(), timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => onLockRef.current(), timeoutMs);
    };

    const onActivity = () => resetTimer();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSinceRef.current = Date.now();
        window.clearTimeout(timer);
      } else {
        const hiddenFor = hiddenSinceRef.current
          ? Date.now() - hiddenSinceRef.current
          : 0;
        hiddenSinceRef.current = null;
        if (hiddenFor >= timeoutMs) {
          onLockRef.current();
          return;
        }
        timer = window.setTimeout(() => onLockRef.current(), timeoutMs - hiddenFor);
      }
    };

    window.addEventListener('keydown', onActivity, { passive: true });
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('pointermove', onActivity, { passive: true });
    window.addEventListener('scroll', onActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('pointermove', onActivity);
      window.removeEventListener('scroll', onActivity);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active, timeoutMinutes]);
}
