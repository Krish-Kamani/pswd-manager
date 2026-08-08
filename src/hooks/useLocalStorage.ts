import { useEffect, useState } from 'react';

/**
 * Persist harmless UI preferences to localStorage.
 *
 * Never use this for credentials, keys, or any vault data. localStorage is
 * only allowed to hold non-sensitive preferences (see SECURITY.md).
 */
export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      // Corrupt or unavailable storage: fall back to the default.
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage may be full or disabled; preferences are non-critical.
    }
  }, [key, value]);

  return [value, setValue];
}
