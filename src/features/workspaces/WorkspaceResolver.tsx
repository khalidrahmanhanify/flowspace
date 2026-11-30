import { Navigate } from 'react-router';
import { FullPageSpinner, ErrorState } from '@/components/ui/misc';
import { errorMessage } from '@/lib/utils';
import { LAST_WORKSPACE_KEY, readLocal, useMyWorkspaces } from './api';

/** /app → last used workspace, the only workspace, or onboarding to create one. */
export default function WorkspaceResolver() {
  const { data, isLoading, error, refetch } = useMyWorkspaces();
  if (isLoading) return <FullPageSpinner label="Loading your workspaces" />;
  if (error) return <ErrorState error={errorMessage(error)} onRetry={() => refetch()} />;
  if (!data || data.length === 0) return <Navigate to="/onboarding" replace />;
  const last = readLocal<string | null>(LAST_WORKSPACE_KEY, null);
  const target = data.find((w) => w.slug === last) ?? data[0];
  return <Navigate to={`/app/${target.slug}/dashboard`} replace />;
}
