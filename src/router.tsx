import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { VaultFilter } from '@/vault/entries';

export type Route =
  | { name: 'dashboard' }
  | { name: 'vault'; filter: VaultFilter }
  | { name: 'entry'; id: string }
  | { name: 'new'; type: 'login' | 'secure_note' }
  | { name: 'edit'; id: string }
  | { name: 'audit' }
  | { name: 'generator' }
  | { name: 'import-export'; tab?: 'import' | 'export' }
  | { name: 'settings' };

interface RouterContextValue {
  route: Route;
  navigate: (route: Route) => void;
  goBack: () => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within a RouterProvider');
  return ctx;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>({ name: 'dashboard' });

  const navigate = useCallback((next: Route) => {
    setRoute(next);
    window.scrollTo({ top: 0 });
  }, []);

  const goBack = useCallback(() => {
    setRoute({ name: 'vault', filter: 'all' });
    window.scrollTo({ top: 0 });
  }, []);

  const value = useMemo(
    () => ({ route, navigate, goBack }),
    [route, navigate, goBack],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}
