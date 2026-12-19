import { useEffect } from 'react';
import { Outlet, useParams } from 'react-router';
import { PageTransition } from '../PageTransition';
import { WifiOff } from 'lucide-react';
import { ErrorState, FullPageSpinner } from '@/components/ui/misc';
import { errorMessage } from '@/lib/utils';
import { useAuth } from '@/features/auth/AuthProvider';
import { LAST_WORKSPACE_KEY, useMyWorkspaces, writeLocal } from '@/features/workspaces/api';
import { WorkspaceProvider } from '@/features/workspaces/WorkspaceContext';
import { useWorkspaceRealtime } from '@/features/realtime/useWorkspaceRealtime';
import NotFoundPage from '@/features/public/NotFoundPage';
import { AppHeader } from './AppHeader';

export default function WorkspaceLayout() {
  const { workspaceSlug } = useParams();
  const { data, isLoading, error, refetch } = useMyWorkspaces();
  const workspace = data?.find((w) => w.slug === workspaceSlug);

  useEffect(() => {
    if (workspace) {
      writeLocal(LAST_WORKSPACE_KEY, workspace.slug);
      document.title = `${workspace.name} · FlowSpace`;
    }
  }, [workspace]);

  if (isLoading) return <FullPageSpinner label="Loading workspace" />;
  if (error) return <ErrorState error={errorMessage(error)} onRetry={() => refetch()} />;
  if (!workspace) {
    return (
      <NotFoundPage
        title="Workspace not available"
        message="This workspace doesn’t exist, or you’re not a member of it. Ask an admin for an invitation."
      />
    );
  }

  return (
    <WorkspaceProvider key={workspace.id} workspace={workspace}>
      <Shell workspaceId={workspace.id} />
    </WorkspaceProvider>
  );
}

function Shell({ workspaceId }: { workspaceId: string }) {
  const { user } = useAuth();
  const status = useWorkspaceRealtime(workspaceId, user!.id);
  return (
    <div className="min-h-dvh bg-canvas px-2 py-2 sm:px-4 sm:py-4 xl:px-[3.4vw] xl:py-[2.6vw]">
      <a
        href="#main"
        className="sr-only rounded-full bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to content
      </a>
      <div className="mx-auto max-w-[1720px] rounded-[28px] bg-shell px-4 pt-4 pb-6 sm:rounded-[var(--radius-shell)] sm:px-7 sm:pt-7 sm:pb-8 xl:px-11 xl:pt-9 xl:pb-11">
        <AppHeader />
        {(status === 'reconnecting' || status === 'offline') && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-2xl bg-amber/25 px-4 py-2.5 text-sm text-text"
          >
            <WifiOff className="h-4 w-4" aria-hidden />
            {status === 'offline'
              ? 'You’re offline. Changes from teammates will appear when you reconnect.'
              : 'Reconnecting to live updates…'}
          </div>
        )}
        <main id="main" tabIndex={-1} className="focus:outline-none">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
