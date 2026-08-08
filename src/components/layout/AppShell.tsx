import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { MobileHeader } from './MobileHeader';
import { MobileNav } from './MobileNav';

/** Authenticated application shell: sidebar (desktop) + mobile chrome. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-vault-bg">
      <Sidebar />
      <MobileHeader />
      <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pl-72 lg:pr-8 lg:pt-8">
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
