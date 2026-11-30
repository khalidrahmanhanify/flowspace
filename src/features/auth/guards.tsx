import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { FullPageSpinner } from '@/components/ui/misc';
import { useAuth } from './AuthProvider';

/** UX guard only — Postgres RLS is the real data boundary. */
export function RequireAuth({
  children,
  allowUnonboarded = false,
}: {
  children: ReactNode;
  allowUnonboarded?: boolean;
}) {
  const { user, profile, loading, profileLoading } = useAuth();
  const location = useLocation();

  if (loading || profileLoading) return <FullPageSpinner label="Checking your session" />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (!allowUnonboarded && profile && !profile.onboarded_at) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/onboarding?next=${next}`} replace />;
  }
  return <>{children}</>;
}

/** For login/signup pages: already-signed-in users go straight to the app. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageSpinner />;
  if (user) {
    const next = new URLSearchParams(location.search).get('next');
    return <Navigate to={safeNext(next)} replace />;
  }
  return <>{children}</>;
}

/** Only allow same-origin relative redirects (prevents open-redirects via ?next=). */
export function safeNext(next: string | null | undefined, fallback = '/app'): string {
  if (!next) return fallback;
  try {
    const decoded = decodeURIComponent(next);
    if (decoded.startsWith('/') && !decoded.startsWith('//') && !decoded.startsWith('/\\'))
      return decoded;
  } catch {
    /* ignore malformed */
  }
  return fallback;
}
