import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, Menu, X } from 'lucide-react';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { Logo } from '@/components/Logo';
import { NAV_GROUPS, LOCK_ACTION } from './navigation';

/** Mobile top bar with a slide-in navigation drawer. */
export function MobileHeader() {
  const [open, setOpen] = useState(false);
  const { route, navigate } = useRouter();
  const { lock } = useVault();

  const go = (item: (typeof NAV_GROUPS)[number]['items'][number]) => {
    setOpen(false);
    navigate(item.to);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-vault-border bg-vault-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open navigation"
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <Logo size="sm" />
          <span className="text-sm font-bold tracking-tight text-white">PSWD Manager</span>
        </div>
        <button
          type="button"
          onClick={() => lock('manual')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-vault-border px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden />
          Lock
        </button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'tween', duration: 0.2 }}
              role="dialog"
              aria-label="Navigation"
              className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-vault-border bg-vault-surface lg:hidden"
            >
              <div className="flex items-center justify-between px-5 pb-4 pt-6">
                <div className="flex items-center gap-3">
                  <Logo />
                  <p className="text-sm font-bold text-white">PSWD Manager</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation"
                  className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/5 hover:text-white"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>

              <nav aria-label="Primary" className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 pb-4">
                {NAV_GROUPS.map((group, index) => (
                  <div key={index}>
                    {group.label && (
                      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                        {group.label}
                      </p>
                    )}
                    <ul className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = item.match(route);
                        return (
                          <li key={item.label}>
                            <button
                              type="button"
                              onClick={() => go(item)}
                              aria-current={active ? 'page' : undefined}
                              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                active
                                  ? 'bg-vault-accent/10 text-vault-accent'
                                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
                              }`}
                            >
                              <item.icon className="h-[18px] w-[18px]" aria-hidden />
                              {item.label}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    lock('manual');
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition hover:bg-white/5 hover:text-zinc-100"
                >
                  <LOCK_ACTION.icon className="h-[18px] w-[18px]" aria-hidden />
                  {LOCK_ACTION.label}
                </button>
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
