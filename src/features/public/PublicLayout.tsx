import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LogoPill } from '@/components/shared/Logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthProvider';

export function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="flex items-center justify-between gap-4">
      <Link to="/" aria-label="FlowSpace home">
        <LogoPill compact />
      </Link>
      <nav aria-label="Account" className="flex items-center gap-2">
        {user ? (
          <Button asChild>
            <Link to="/app">Open app</Link>
          </Button>
        ) : (
          <>
            <Button asChild variant="secondary" className="hidden sm:inline-flex">
              <Link to="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Get started</Link>
            </Button>
          </>
        )}
      </nav>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-line pt-8 text-sm text-subtle sm:flex-row">
      <p>© {new Date().getFullYear()} FlowSpace. Free during the pilot.</p>
      <nav aria-label="Legal" className="flex gap-5">
        <Link to="/privacy" className="hover:text-text">
          Privacy
        </Link>
        <Link to="/terms" className="hover:text-text">
          Terms
        </Link>
        <Link to="/login" className="hover:text-text">
          Sign in
        </Link>
      </nav>
    </footer>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas px-3 py-3 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1360px] rounded-[var(--radius-shell)] bg-shell px-5 py-6 sm:px-10 sm:py-8">
        <PublicHeader />
        {children}
        <PublicFooter />
      </div>
    </div>
  );
}
