import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LogoPill } from '@/components/shared/Logo';

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-canvas px-4 py-6 sm:py-10">
      <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[var(--radius-shell)] bg-shell lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex">
          <Link to="/" aria-label="FlowSpace home">
            <LogoPill />
          </Link>
          <div className="relative z-10">
            <p className="max-w-md text-4xl leading-tight font-medium tracking-tight">
              Projects, timelines and your team — finally in one calm place.
            </p>
            <ul className="mt-8 space-y-3 text-white/70">
              <li className="flex items-center gap-3">
                <Dot /> Multi-workspace, with real roles
              </li>
              <li className="flex items-center gap-3">
                <Dot /> Kanban, list and hourly timeline
              </li>
              <li className="flex items-center gap-3">
                <Dot /> Honest analytics from your own data
              </li>
            </ul>
          </div>
          <div
            aria-hidden
            className="hatch-light pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-lavender/40"
          />
          <p className="relative z-10 text-sm text-white/40">Free to use during the pilot.</p>
        </aside>
        <main className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:py-14">
          <Link to="/" className="mb-8 lg:hidden" aria-label="FlowSpace home">
            <LogoPill compact />
          </Link>
          <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-subtle">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-subtle">{footer}</div>}
        </main>
      </div>
    </div>
  );
}

function Dot() {
  return <span className="h-2 w-2 rounded-full bg-lime" aria-hidden />;
}
