import { useEffect } from 'react';

/**
 * Privacy mode: when the window loses focus, optionally blur the entire
 * application so sensitive content is not visible on screen.
 */
export function usePrivacyMode(privacyMode: boolean, blurOnBlur: boolean): void {
  useEffect(() => {
    if (!privacyMode || !blurOnBlur) return;

    const onBlur = () => document.documentElement.classList.add('privacy-blur');
    const onFocus = () => document.documentElement.classList.remove('privacy-blur');

    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.documentElement.classList.remove('privacy-blur');
    };
  }, [privacyMode, blurOnBlur]);
}
