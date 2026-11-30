import { Link } from 'react-router';
import { cn } from '@/lib/utils';
import { projectStatusCounts } from '@/lib/analytics';
import type { ProjectStatus } from '@/lib/supabase/types';
import { Skeleton } from '@/components/ui/misc';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects, PROJECT_STATUS_LABEL } from '@/features/projects/api';

const CARDS: { status: ProjectStatus; dark?: boolean; stroke: string; track: string }[] = [
  { status: 'in_progress', dark: true, stroke: '#D9F83F', track: 'rgba(255,255,255,0.14)' },
  { status: 'completed', stroke: '#0B1512', track: '#E9EAEA' },
  { status: 'under_review', stroke: '#F63D5B', track: '#E9EAEA' },
];

/** Project counts by status (active, non-archived projects). Ring = share of all active projects. */
export function StatusSummary({ className }: { className?: string }) {
  const { workspace, base } = useWorkspace();
  const projects = useProjects(workspace.id);
  if (projects.isLoading) return <Skeleton className={cn('h-[64px]', className)} />;
  const { counts, total } = projectStatusCounts(projects.data ?? []);
  return (
    <ul className={cn('grid gap-3 sm:grid-cols-3', className)} aria-label="Projects by status">
      {CARDS.map((c) => {
        const n = counts[c.status];
        const share = total ? n / total : 0;
        return (
          <li key={c.status}>
            <Link
              to={`${base}/projects?status=${c.status}`}
              className={cn(
                'flex h-[64px] items-center gap-2.5 rounded-[20px] px-3 transition-colors',
                c.dark
                  ? 'dark-surface bg-ink text-white hover:bg-ink-2'
                  : 'bg-muted-2 text-text hover:bg-muted',
              )}
            >
              <Ring share={share} stroke={c.stroke} track={c.track} />
              <span className="min-w-0 whitespace-nowrap">
                <span className="block text-[15px] leading-tight tabular">
                  {n} {n === 1 ? 'Project' : 'Projects'}
                </span>
                <span className={cn('block text-[13px]', c.dark ? 'text-white/55' : 'text-subtle')}>
                  {PROJECT_STATUS_LABEL[c.status]}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Ring({ share, stroke, track }: { share: number; stroke: string; track: string }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <svg width="36" height="36" viewBox="0 0 44 44" className="shrink-0 -rotate-90" aria-hidden>
      <circle cx="22" cy="22" r={r} fill="none" stroke={track} strokeWidth="6" />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke={stroke}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${Math.max(share * c, share > 0 ? 4 : 0)} ${c}`}
      />
    </svg>
  );
}
