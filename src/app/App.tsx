import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { isSupabaseConfigured } from '@/lib/env';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { RedirectIfAuthed, RequireAuth } from '@/features/auth/guards';
import { FullPageSpinner } from '@/components/ui/misc';
import { ErrorBoundary } from './ErrorBoundary';
import { ConfigMissingPage } from '@/features/public/ConfigMissingPage';
import { appSection, PageTransition, ScrollToTop } from './PageTransition';

const LandingPage = lazy(() => import('@/features/public/LandingPage'));
const LegalPages = lazy(() => import('@/features/public/LegalPages'));
const NotFoundPage = lazy(() => import('@/features/public/NotFoundPage'));
const AuthPages = lazy(() => import('@/features/auth/routes'));
const OnboardingPage = lazy(() => import('@/features/onboarding/OnboardingPage'));
const InviteAcceptPage = lazy(() => import('@/features/team/InviteAcceptPage'));
const WorkspaceResolver = lazy(() => import('@/features/workspaces/WorkspaceResolver'));
const WorkspaceLayout = lazy(() => import('./layout/WorkspaceLayout'));
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const ProjectsPage = lazy(() => import('@/features/projects/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('@/features/projects/ProjectDetailPage'));
const TasksPage = lazy(() => import('@/features/tasks/TasksPage'));
const TeamPage = lazy(() => import('@/features/team/TeamPage'));
const EventsPage = lazy(() => import('@/features/events/EventsPage'));
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage'));
const IntegrationsPage = lazy(() => import('@/features/integrations/IntegrationsPage'));
const WorkspaceSettingsPage = lazy(() => import('@/features/settings/WorkspaceSettingsPage'));
const ProfilePage = lazy(() => import('@/features/settings/ProfilePage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, err) =>
        count < 2 && !/permission|JWT|not found/i.test(String((err as Error)?.message)),
      refetchOnWindowFocus: true,
    },
  },
});

function Page({ children }: { children: ReactNode }) {
  return <Suspense fallback={<FullPageSpinner />}>{children}</Suspense>;
}

export function App() {
  if (!isSupabaseConfigured) return <ConfigMissingPage />;
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthProvider>
            <ScrollToTop />
            <Page>
              <PageTransition scope={appSection}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/privacy" element={<LegalPages kind="privacy" />} />
                  <Route path="/terms" element={<LegalPages kind="terms" />} />
                  <Route
                    path="/login"
                    element={
                      <RedirectIfAuthed>
                        <AuthPages page="login" />
                      </RedirectIfAuthed>
                    }
                  />
                  <Route
                    path="/signup"
                    element={
                      <RedirectIfAuthed>
                        <AuthPages page="signup" />
                      </RedirectIfAuthed>
                    }
                  />
                  <Route path="/forgot-password" element={<AuthPages page="forgot" />} />
                  <Route path="/reset-password" element={<AuthPages page="reset" />} />
                  <Route path="/auth/callback" element={<AuthPages page="callback" />} />
                  <Route path="/invite/:token" element={<InviteAcceptPage />} />
                  <Route
                    path="/onboarding"
                    element={
                      <RequireAuth allowUnonboarded>
                        <OnboardingPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/app"
                    element={
                      <RequireAuth>
                        <WorkspaceResolver />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/app/profile"
                    element={
                      <RequireAuth>
                        <ProfilePage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/app/:workspaceSlug"
                    element={
                      <RequireAuth>
                        <WorkspaceLayout />
                      </RequireAuth>
                    }
                  >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="projects" element={<ProjectsPage />} />
                    <Route path="projects/:projectId" element={<ProjectDetailPage />} />
                    <Route path="tasks" element={<TasksPage />} />
                    <Route path="team" element={<TeamPage />} />
                    <Route path="events" element={<EventsPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="integrations" element={<IntegrationsPage />} />
                    <Route path="settings" element={<WorkspaceSettingsPage />} />
                    <Route path="*" element={<NotFoundPage inApp />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </PageTransition>
            </Page>
            <Toaster
              position="bottom-right"
              richColors
              closeButton
              toastOptions={{ className: 'rounded-2xl' }}
            />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
