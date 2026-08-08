import { useMemo } from 'react';
import { useRouter } from '@/router';
import { useVault } from '@/hooks/useVault';
import { Logo } from '@/components/Logo';
import { NAV_GROUPS, LOCK_ACTION } from './navigation';
import { motion } from 'framer-motion';

function NavButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: typeof LOCK_ACTION.icon;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 ${
        active
          ? 'bg-vault-accent/10 text-vault-accent'
          : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'
      }`}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
      <span className="truncate">{label}</span>
      {active && (
        <motion.span
          layoutId="nav-active-dot"
          className="ml-auto h-1.5 w-1.5 rounded-full bg-vault-accent"
          aria-hidden
        />
      )}
    </button>
  );
}

/** Desktop sidebar navigation. */
export function Sidebar() {
  const { route, navigate } = useRouter();
  const { lock } = useVault();

  const isActive = useMemo(
    () => (item: (typeof NAV_GROUPS)[number]['items'][number]) => item.match(route),
    [route],
  );

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-vault-border bg-vault-surface/60 backdrop-blur lg:flex">
      <div className="flex items-center gap-3 px-5 pb-5 pt-6">
        <Logo />
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight text-white">PSWD Manager</p>
          <p className="text-[11px] text-zinc-500">Local-first encrypted vault</p>
        </div>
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
              {group.items.map((item) => (
                <li key={item.label}>
                  <NavButton
                    icon={item.icon}
                    label={item.label}
                    active={isActive(item)}
                    onClick={() => navigate(item.to)}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-vault-border p-3">
        <NavButton
          icon={LOCK_ACTION.icon}
          label={LOCK_ACTION.label}
          onClick={() => lock('manual')}
        />
      </div>
    </aside>
  );
}
