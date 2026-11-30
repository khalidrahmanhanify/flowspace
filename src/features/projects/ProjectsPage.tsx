import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Archive,
  ArchiveRestore,
  FolderKanban,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  CalendarDays,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage, pluralize } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import { projectProgress } from '@/lib/analytics';
import type { Project, ProjectStatus } from '@/lib/supabase/types';
import { Button, IconButton } from '@/components/ui/button';
import { Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/ui/confirm';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useTasks } from '@/features/tasks/api';
import { PROJECT_STATUS_LABEL, useDeleteProject, useProjects, useUpdateProject } from './api';
import { ProjectFormDialog } from './ProjectFormDialog';
import { ProjectIcon } from './ProjectIcon';

type Filter = 'all' | ProjectStatus | 'archived';
const FILTERS: Filter[] = [
  'all',
  'in_progress',
  'under_review',
  'on_hold',
  'completed',
  'archived',
];

export const STATUS_PILL: Record<ProjectStatus, string> = {
  in_progress: 'bg-lime text-ink',
  under_review: 'bg-coral-soft text-[#a3122b]',
  on_hold: 'bg-amber/30 text-ink',
  completed: 'bg-ink text-white',
};

export default function ProjectsPage() {
  const { workspace, can } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const filter = (
    FILTERS.includes(params.get('status') as Filter) ? params.get('status') : 'all'
  ) as Filter;
  const projects = useProjects(workspace.id);
  const tasks = useTasks(workspace.id);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const list = useMemo(() => {
    const all = projects.data ?? [];
    if (filter === 'archived') return all.filter((p) => p.archived_at);
    const active = all.filter((p) => !p.archived_at);
    return filter === 'all' ? active : active.filter((p) => p.status === filter);
  }, [projects.data, filter]);

  const counts = useMemo(() => {
    const all = projects.data ?? [];
    const c: Record<string, number> = { all: 0, archived: 0 };
    for (const p of all) {
      if (p.archived_at) c.archived++;
      else {
        c.all++;
        c[p.status] = (c[p.status] ?? 0) + 1;
      }
    }
    return c;
  }, [projects.data]);

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every project in this workspace. Progress = completed tasks ÷ all non-cancelled tasks."
        actions={
          can.write && (
            <Button
              size="lg"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden /> New project
            </Button>
          )
        }
      />
      <div
        role="tablist"
        aria-label="Filter projects by status"
        className="scrollbar-thin -mx-1 mb-6 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setParams(f === 'all' ? {} : { status: f })}
            className={cn(
              'h-11 shrink-0 rounded-full px-5 text-[15px]',
              filter === f ? 'bg-ink text-white' : 'bg-muted hover:bg-[#dfe1e0]',
            )}
          >
            {f === 'all' ? 'All active' : f === 'archived' ? 'Archived' : PROJECT_STATUS_LABEL[f]}{' '}
            <span className="ml-1 opacity-60 tabular">{counts[f] ?? 0}</span>
          </button>
        ))}
      </div>

      {projects.isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-56 rounded-[28px]" />
          ))}
        </div>
      ) : projects.error ? (
        <ErrorState error={errorMessage(projects.error)} onRetry={() => projects.refetch()} />
      ) : list.length === 0 ? (
        <Card className="py-10">
          <EmptyState
            icon={<FolderKanban />}
            title={filter === 'all' ? 'No projects yet' : 'Nothing here'}
            description={
              filter === 'all'
                ? 'Create a project to group related tasks, events and deadlines.'
                : 'No projects match this filter.'
            }
            action={
              can.write && filter === 'all' ? (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden /> New project
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <li key={p.id}>
              <ProjectCard
                project={p}
                progress={projectProgress((tasks.data ?? []).filter((t) => t.project_id === p.id))}
                onEdit={() => {
                  setEditing(p);
                  setFormOpen(true);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <ProjectFormDialog open={formOpen} onOpenChange={setFormOpen} project={editing} />
    </>
  );
}

function ProjectCard({
  project: p,
  progress,
  onEdit,
}: {
  project: Project;
  progress: ReturnType<typeof projectProgress>;
  onEdit: () => void;
}) {
  const { workspace, can, base } = useWorkspace();
  const { user } = useAuth();
  const update = useUpdateProject(workspace.id);
  const del = useDeleteProject(workspace.id);
  const [confirm, setConfirm] = useState(false);
  const canDelete = can.admin || (can.write && p.created_by === user?.id);

  const archive = (archived: boolean) =>
    update.mutate(
      { id: p.id, patch: { archived_at: archived ? new Date().toISOString() : null } },
      {
        onSuccess: () => toast.success(archived ? 'Project archived' : 'Project restored'),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );

  return (
    <Card as="article" className={cn('flex h-full flex-col p-6', p.archived_at && 'opacity-75')}>
      <div className="flex items-start gap-4">
        <ProjectIcon icon={p.icon} color={p.color} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl">
            <Link to={`${base}/projects/${p.id}`} className="hover:underline">
              {p.name}
            </Link>
          </h2>
          <span
            className={cn(
              'mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium',
              p.archived_at ? 'bg-muted text-subtle-2' : STATUS_PILL[p.status],
            )}
          >
            {p.archived_at ? 'Archived' : PROJECT_STATUS_LABEL[p.status]}
          </span>
        </div>
        {can.write && (
          <Menu
            trigger={
              <IconButton label={`Actions for ${p.name}`} variant="ghost" size="icon-sm">
                <MoreHorizontal className="h-5 w-5" aria-hidden />
              </IconButton>
            }
          >
            <MenuItem icon={<Pencil />} onSelect={onEdit}>
              Edit
            </MenuItem>
            {p.archived_at ? (
              <MenuItem icon={<ArchiveRestore />} onSelect={() => archive(false)}>
                Restore
              </MenuItem>
            ) : (
              <MenuItem icon={<Archive />} onSelect={() => archive(true)}>
                Archive
              </MenuItem>
            )}
            {canDelete && (
              <>
                <MenuSeparator />
                <MenuItem icon={<Trash2 />} danger onSelect={() => setConfirm(true)}>
                  Delete…
                </MenuItem>
              </>
            )}
          </Menu>
        )}
      </div>
      <p className="mt-4 line-clamp-2 min-h-10 text-sm text-subtle-2">
        {p.description || 'No description.'}
      </p>
      <div className="mt-auto pt-5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-subtle">
            {progress.total ? `${progress.done}/${pluralize(progress.total, 'task')}` : 'No tasks'}
          </span>
          <span className="tabular">
            {progress.percent === null ? '—' : `${progress.percent}%`}
          </span>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${p.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent ?? 0}
        >
          <div
            className="h-full rounded-full bg-lime-2"
            style={{ width: `${progress.percent ?? 0}%` }}
          />
        </div>
        {p.due_at && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-subtle">
            <CalendarDays className="h-4 w-4" aria-hidden /> Due {fmt.longDay(p.due_at)}
          </p>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete “${p.name}”?`}
        description="The project is permanently deleted. Its tasks are kept but no longer belong to a project. Consider archiving instead — it can be restored."
        confirmLabel="Delete project"
        typeToConfirm={p.name}
        onConfirm={async () => {
          try {
            await del.mutateAsync(p.id);
            toast.success('Project deleted');
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </Card>
  );
}
