import { useLayoutEffect, ViewTransition, type ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Animates route changes with the View Transitions API through React's <ViewTransition>.
 * The router already wraps navigations in startTransition, so React waits for lazy pages to
 * load, then cross-fades the old page out and slides the new one in. Browsers without the API
 * just swap pages instantly.
 *
 * `scope` picks what counts as "a different page" for this boundary (defaults to the pathname);
 * a nested boundary can animate just its own area while the outer one stays still.
 */
export function PageTransition({
  children,
  scope,
}: {
  children: ReactNode;
  scope?: (pathname: string) => string;
}) {
  const { pathname } = useLocation();
  const key = scope ? scope(pathname) : pathname;
  return (
    <ViewTransition key={key} enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}

/** New pages start at the top; back/forward keeps the browser's own scroll restoration. */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, type]);
  return null;
}

/** Everything inside one workspace shares a shell, so the shell itself doesn't animate. */
export function appSection(pathname: string) {
  const m = /^\/app\/([^/]+)(?:\/|$)/.exec(pathname);
  return m && m[1] !== 'profile' ? `/app/${m[1]}` : pathname;
}
