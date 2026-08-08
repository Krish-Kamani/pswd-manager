import {
  Database,
  Dices,
  FileDown,
  FileUp,
  KeyRound,
  LayoutDashboard,
  Lock,
  Settings,
  ShieldAlert,
  Star,
  StickyNote,
  type LucideIcon,
} from 'lucide-react';
import type { Route } from '@/router';

export interface NavItem {
  icon: LucideIcon;
  label: string;
  to: Route;
  match: (route: Route) => boolean;
}

export interface NavGroup {
  label?: string;
  items: NavItem[];
}

function matchesName(route: Route, name: Route['name']): boolean {
  return route.name === name;
}

function matchesVaultFilter(route: Route, filter: string): boolean {
  return route.name === 'vault' && route.filter === filter;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        icon: LayoutDashboard,
        label: 'Dashboard',
        to: { name: 'dashboard' },
        match: (r) => matchesName(r, 'dashboard'),
      },
    ],
  },
  {
    label: 'Vault',
    items: [
      {
        icon: Database,
        label: 'All Items',
        to: { name: 'vault', filter: 'all' },
        match: (r) => r.name === 'vault' && r.filter === 'all',
      },
      {
        icon: KeyRound,
        label: 'Logins',
        to: { name: 'vault', filter: 'logins' },
        match: (r) => matchesVaultFilter(r, 'logins'),
      },
      {
        icon: StickyNote,
        label: 'Secure Notes',
        to: { name: 'vault', filter: 'notes' },
        match: (r) => matchesVaultFilter(r, 'notes'),
      },
      {
        icon: Star,
        label: 'Favorites',
        to: { name: 'vault', filter: 'favorites' },
        match: (r) => matchesVaultFilter(r, 'favorites'),
      },
    ],
  },
  {
    label: 'Security',
    items: [
      {
        icon: ShieldAlert,
        label: 'Security Audit',
        to: { name: 'audit' },
        match: (r) => matchesName(r, 'audit'),
      },
      {
        icon: Dices,
        label: 'Password Generator',
        to: { name: 'generator' },
        match: (r) => matchesName(r, 'generator'),
      },
    ],
  },
  {
    label: 'Tools',
    items: [
      {
        icon: FileDown,
        label: 'Export',
        to: { name: 'import-export', tab: 'export' },
        match: (r) => r.name === 'import-export' && r.tab === 'export',
      },
      {
        icon: FileUp,
        label: 'Import',
        to: { name: 'import-export', tab: 'import' },
        match: (r) => r.name === 'import-export' && r.tab === 'import',
      },
    ],
  },
  {
    items: [
      {
        icon: Settings,
        label: 'Settings',
        to: { name: 'settings' },
        match: (r) => matchesName(r, 'settings'),
      },
    ],
  },
];

export const LOCK_ACTION = {
  icon: Lock,
  label: 'Lock Vault',
} as const;
