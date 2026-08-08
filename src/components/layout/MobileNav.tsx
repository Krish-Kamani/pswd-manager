import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { Database, LayoutDashboard, Lock, Settings, StickyNote } from 'lucide-react';

const PRIMARY_ACTIONS = [
  { icon: LayoutDashboard, label: 'Home', to: { name: 'dashboard' } as const },
  { icon: Database, label: 'Vault', to: { name: 'vault', filter: 'all' } as const },
  { icon: StickyNote, label: 'Notes', to: { name: 'vault', filter: 'notes' } as const },
  { icon: Settings, label: 'Settings', to: { name: 'settings' } as const },
];

/** Touch-friendly bottom navigation for phones. */
export function MobileNav() {
  const { route, navigate } = useRouter();
  const { lock } = useVault();

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-vault-border bg-vault-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="flex items-stretch justify-around">
        {PRIMARY_ACTIONS.map((action) => {
          const active = route.name === action.to.name;
          return (
            <button
              key={action.label}
              type="button"
              onClick={() => navigate(action.to)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                active ? 'text-vault-accent' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <action.icon className="h-5 w-5" aria-hidden />
              {action.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => lock('manual')}
          className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium text-zinc-500 transition-colors hover:text-zinc-300"
        >
          <Lock className="h-5 w-5" aria-hidden />
          Lock
        </button>
      </div>
    </nav>
  );
}
