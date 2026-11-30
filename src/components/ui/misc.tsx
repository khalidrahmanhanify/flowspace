import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn, initials } from '@/lib/utils';
import type { Profile } from '@/lib/supabase/types';

export function Card({
  className,
  children,
  as: As = 'section',
  ...rest
}: {
  className?: string;
  children: ReactNode;
  as?: 'section' | 'div' | 'article';
  'aria-labelledby'?: string;
  'aria-label'?: string;
}) {
  return (
    <As className={cn('rounded-[var(--radius-card)] bg-surface shadow-card', className)} {...rest}>
      {children}
    </As>
  );
}

const AVATAR_TONES = [
  'bg-lime text-ink',
  'bg-lavender text-white',
  'bg-ink text-lime',
  'bg-sky text-ink',
  'bg-amber text-ink',
  'bg-mint text-ink',
];

function toneFor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

export function Avatar({
  profile,
  size = 40,
  className,
  ring,
}: {
  profile: Pick<Profile, 'id' | 'display_name' | 'avatar_url'> | null | undefined;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const name = profile?.display_name || 'Unknown';
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };
  const base = cn(
    'inline-grid shrink-0 place-items-center overflow-hidden rounded-full font-medium select-none',
    ring && 'ring-[3px] ring-surface',
    className,
  );
  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={name}
        style={style}
        className={cn(base, 'object-cover')}
        referrerPolicy="no-referrer"
        loading="lazy"
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      style={style}
      className={cn(base, toneFor(profile?.id ?? name))}
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({
  profiles,
  max = 3,
  size = 40,
  total,
  className,
  ringClass,
}: {
  profiles: Pick<Profile, 'id' | 'display_name' | 'avatar_url'>[];
  max?: number;
  size?: number;
  total?: number;
  className?: string;
  ringClass?: string;
}) {
  const shown = profiles.slice(0, max);
  const extra = (total ?? profiles.length) - shown.length;
  return (
    <div className={cn('flex items-center', className)}>
      {shown.map((p, i) => (
        <Avatar
          key={p.id}
          profile={p}
          size={size}
          ring
          className={cn(i > 0 && '-ml-2.5', ringClass)}
        />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            '-ml-2.5 inline-grid place-items-center rounded-full bg-muted text-xs font-medium text-text ring-[3px] ring-surface',
            ringClass,
          )}
          style={{ width: size, height: size }}
          aria-label={`${extra} more`}
        >
          {extra}+
        </span>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-2xl bg-muted', className)} />;
}

export function Spinner({ label = 'Loading', className }: { label?: string; className?: string }) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center gap-2 text-subtle', className)}
    >
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function FullPageSpinner({ label }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center">
      <Spinner label={label} />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  tone = 'light',
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  tone?: 'light' | 'dark';
}) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-4 py-8 text-center', className)}
    >
      {icon && (
        <div
          className={cn(
            'mb-3 grid h-12 w-12 place-items-center rounded-2xl [&>svg]:h-5 [&>svg]:w-5',
            tone === 'dark' ? 'bg-white/10 text-lime' : 'bg-muted text-ink',
          )}
        >
          {icon}
        </div>
      )}
      <p className={cn('font-medium', tone === 'dark' ? 'text-white' : 'text-text')}>{title}</p>
      {description && (
        <p
          className={cn('mt-1 max-w-xs text-sm', tone === 'dark' ? 'text-white/60' : 'text-subtle')}
        >
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="text-sm text-[#a3122b]">{error}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-full bg-muted px-4 py-2 text-sm font-medium hover:bg-[#dfe1e0]"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium',
        className,
      )}
    >
      {children}
    </span>
  );
}
