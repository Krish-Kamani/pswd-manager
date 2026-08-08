import { RouterProvider, useRouter } from '@/router';
import { ToastProvider } from '@/hooks/useToast';
import { VaultProvider, useVault } from '@/hooks/useVault';
import { AppShell } from '@/components/layout/AppShell';
import { Logo } from '@/components/Logo';
import { FirstLaunchPage } from '@/pages/FirstLaunchPage';
import { UnlockPage } from '@/pages/UnlockPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { VaultListPage } from '@/pages/VaultListPage';
import { EntryDetailPage } from '@/pages/EntryDetailPage';
import { EntryFormPage } from '@/pages/EntryFormPage';
import { AuditPage } from '@/pages/AuditPage';
import { GeneratorPage } from '@/pages/GeneratorPage';
import { ImportExportPage } from '@/pages/ImportExportPage';
import { SettingsPage } from '@/pages/SettingsPage';

function SplashScreen() {
  return (
    <div
      role="status"
      aria-label="Loading PSWD Manager"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-vault-bg"
    >
      <Logo size="lg" />
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-vault-border border-t-vault-accent" />
      <p className="text-xs text-zinc-600">Checking local vault...</p>
    </div>
  );
}

function PageRouter() {
  const { route } = useRouter();
  switch (route.name) {
    case 'dashboard':
      return <DashboardPage />;
    case 'vault':
      return <VaultListPage />;
    case 'entry':
      return <EntryDetailPage id={route.id} />;
    case 'new':
      return <EntryFormPage mode={{ kind: 'new', type: route.type }} />;
    case 'edit':
      return <EntryFormPage mode={{ kind: 'edit', id: route.id }} />;
    case 'audit':
      return <AuditPage />;
    case 'generator':
      return <GeneratorPage />;
    case 'import-export':
      return <ImportExportPage tab={route.tab} />;
    case 'settings':
      return <SettingsPage />;
    default:
      return <DashboardPage />;
  }
}

/** Gate the app on vault status, then route within the shell. */
function AppContent() {
  const { status } = useVault();

  if (status === 'checking') return <SplashScreen />;
  if (status === 'no-vault') return <FirstLaunchPage />;
  if (status === 'locked') return <UnlockPage />;

  return (
    <AppShell>
      <PageRouter />
    </AppShell>
  );
}

export function App() {
  return (
    <ToastProvider>
      <VaultProvider>
        <RouterProvider>
          <AppContent />
        </RouterProvider>
      </VaultProvider>
    </ToastProvider>
  );
}
