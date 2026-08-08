// Verifies which lucide-react icons exist in the installed package.
import { readFileSync } from 'node:fs';

const content = readFileSync(
  'node_modules/lucide-react/dist/lucide-react.d.ts',
  'utf8',
);

const wanted = [
  'LayoutDashboard', 'KeyRound', 'StickyNote', 'Star', 'ShieldAlert',
  'Sparkles', 'FileUp', 'FileDown', 'Settings', 'Lock', 'Menu', 'Plus',
  'Search', 'Copy', 'Eye', 'EyeOff', 'X', 'Check', 'Trash2', 'Pencil',
  'Globe', 'User', 'Mail', 'AlertTriangle', 'Clock', 'ShieldCheck',
  'RefreshCw', 'ChevronDown', 'ChevronRight', 'Dices', 'FolderLock',
  'Database', 'Unlock', 'Download', 'Upload', 'Clipboard', 'Shield',
  'Info', 'Wand2', 'Loader2', 'Tag', 'Heart', 'ArrowLeft', 'ArrowRight',
  'Timer', 'Ban', 'CircleAlert', 'CircleCheck', 'ArrowUpDown', 'SlidersHorizontal',
];

const declared = new Set(
  Array.from(content.matchAll(/declare const (\w+):/g), (m) => m[1]),
);

for (const icon of wanted) {
  console.log(icon, declared.has(icon) ? 'OK' : 'MISSING');
}
