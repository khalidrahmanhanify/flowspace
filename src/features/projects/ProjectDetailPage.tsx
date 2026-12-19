import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarDays,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import { projectProgress } from '@/lib/analytics';
import { Button } from '@/components/ui/button';
import { Avatar, Card, EmptyState, Skeleton } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { BOARD_COLUMNS, TASK_STATUS_LABEL, useTasks } from '@/features/tasks/api';
import { PriorityTag, StatusChip } from '@/features/tasks/TaskBits';
import { TaskFormDialog } from '@/features/tasks/TaskFormDialog';
import { TaskDetailDialog } from '@/features/tasks/TaskDetailDialog';
import { useEvents } from '@/features/events/api';
import { useActivity, describeActivity } from '@/features/notifications/api';
import NotFoundPage from '@/features/public/NotFoundPage';
import { PROJECT_STATUS_LABEL, useDeleteProject, useProjects, useUpdateProject } from './api';
import { ProjectFormDialog } from './ProjectFormDialog';
import { ProjectIcon } from './ProjectIcon';
import { STATUS_PILL } from './ProjectsPage';

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const { user, timezone } = useAuth();
  const { workspace, can, base, memberById } = useWorkspace();
  const navigate = useNavigate();
  const projects = useProjects(workspace.id);
  const tasks = useTasks(workspace.id);
  const events = useEvents(workspace.id);
  const activity = useActivity(workspace.id);
  const update = useUpdateProject(workspace.id);
  const del = useDeleteProject(workspace.id);
  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);

  const project = projects.data?.find((p) => p.id === projectId);
  const projectTasks = useMemo(
    () => (tasks.data ?? []).filter((t) => t.project_id === projectId),
    [tasks.data, projectId],
  );
  const progress = projectProgress(projectTasks);
  const upcoming = (events.data ?? [])
    .filter((e) => e.project_id === projectId && !e.cancelled_at && new Date(e.end_at) > new Date())
    .slice(0, 5);
  const taskIds = new Set(projectTasks.map((t) => t.id));
  const history = (activity.data ?? [])
    .filter((a) => a.entity_id === projectId || (a.entity_id && taskIds.has(a.entity_id)))
    .slice(0, 8);

  if (projects.isLoading) return <Skeleton className="mt-12 h-96 rounded-[28px]" />;
  if (!project)
    return (
      <NotFoundPage
        inApp
        title="Project not found"
        message="It may have been deleted, or it belongs to another workspace."
      />
    );
  const canDelete = can.admin || (can.write && project.created_by === user?.id);

  return (
    <>
      <Link
        to={`${base}/projects`}
        className="mt-8 inline-flex items-center gap-2 text-sm text-subtle hover:text-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> All projects
      </Link>
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 items-start gap-5">
          <ProjectIcon
            icon={project.icon}
            color={project.color}
            size={72}
            className="rounded-[22px]"
          />
          <div className="min-w-0">
            <h1 className="text-4xl font-medium tracking-[-0.03em] break-words sm:text-5xl">
              {project.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 font-medium',
                  project.archived_at ? 'bg-muted' : STATUS_PILL[project.status],
                )}
              >
                {project.archived_at ? 'Archived' : PROJECT_STATUS_LABEL[project.status]}
              </span>
              {(project.start_at || project.due_at) && (
                <span className="flex items-center gap-1.5 text-subtle">
                  <CalendarDays className="h-4 w-4" aria-hidden />
                  {project.start_at ? fmt.longDay(project.start_at) : '…'} →{' '}
                  {project.due_at ? fmt.longDay(project.due_at) : '…'}
                </span>
              )}
            </div>
          </div>
        </div>
        {can.write && (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setTaskOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Add task
            </Button>
            <Button variant="secondary" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" aria-hidden /> Edit
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                update.mutate(
                  {
                    id: project.id,
                    patch: { archived_at: project.archived_at ? null : new Date().toISOString() },
                  },
                  {
                    onSuccess: () =>
                      toast.success(project.archived_at ? 'Project restored' : 'Project archived'),
                    onError: (e) => toast.error(errorMessage(e)),
                  },
                )
              }
            >
              {project.archived_at ? (
                <ArchiveRestore className="h-4 w-4" aria-hidden />
              ) : (
                <Archive className="h-4 w-4" aria-hidden />
              )}
              {project.archived_at ? 'Restore' : 'Archive'}
            </Button>
            {canDelete && (
              <Button variant="secondary" className="text-coral" onClick={() => setConfirm(true)}>
                <Trash2 className="h-4 w-4" aria-hidden /> Delete
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="text-lg font-medium">Overview</h2>
            <p className="mt-2 whitespace-pre-wrap text-subtle-2">
              {project.description || 'No description.'}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <Metric
                label="Progress"
                value={progress.percent === null ? '—' : `${progress.percent}%`}
              />
              <Metric label="Completed" value={`${progress.done}`} />
              <Metric
                label="Open tasks"
                value={`${projectTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length}`}
              />
            </div>
            <p className="mt-3 text-xs text-subtle">
              Progress = completed tasks ÷ all non-cancelled tasks in this project.
            </p>
          </Card>
          <Card className="p-6" aria-labelledby="ptasks">
            <h2 id="ptasks" className="text-lg font-medium">
              Tasks
            </h2>
            {tasks.isLoading ? (
              <Skeleton className="mt-4 h-40" />
            ) : projectTasks.length === 0 ? (
              <EmptyState
                title="No tasks yet"
                description="Break this project into tasks to track progress."
                action={
                  can.write ? (
                    <Button size="sm" onClick={() => setTaskOpen(true)}>
                      Add task
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              BOARD_COLUMNS.map((status) => {
                const group = projectTasks.filter((t) => t.status === status);
                if (!group.length) return null;
                return (
                  <section key={status} className="mt-5">
                    <h3 className="mb-2 text-sm font-medium text-subtle">
                      {TASK_STATUS_LABEL[status]} · {group.length}
                    </h3>
                    <ul className="divide-y divide-line rounded-2xl border border-line">
                      {group.map((t) => {
                        const a = t.assignee_id ? memberById.get(t.assignee_id)?.profile : null;
                        return (
                          <li key={t.id}>
                            <button
                              onClick={() => setDetail(t.id)}
                              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted-2"
                            >
                              <StatusChip status={t.status} />
                              <span className="min-w-0 flex-1 truncate">{t.title}</span>
                              <PriorityTag
                                priority={t.priority}
                                className="hidden sm:inline-flex"
                              />
                              {t.due_at && (
                                <span className="hidden text-xs text-subtle md:inline">
                                  {fmt.shortDate(t.due_at, timezone)}
                                </span>
                              )}
                              {a ? (
                                <Avatar profile={a} size={26} />
                              ) : (
                                <span className="text-xs text-subtle">—</span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="text-lg font-medium">Upcoming events</h2>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-sm text-subtle">No upcoming events linked to this project.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {upcoming.map((e) => (
                  <li key={e.id} className="rounded-2xl bg-muted-2 p-3 text-sm">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-subtle">
                      {fmt.dateTime(e.start_at, timezone)} – {fmt.time(e.end_at, timezone)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <Link
              to={`${base}/events`}
              className="mt-3 inline-block text-sm text-subtle hover:text-text"
            >
              Open schedule
            </Link>
          </Card>
          <Card className="p-6">
            <h2 className="text-lg font-medium">Recent activity</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-subtle">No recent activity.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {history.map((a) => (
                  <li key={a.id} className="text-sm">
                    <span className="font-medium">
                      {(a.actor_id && memberById.get(a.actor_id)?.profile?.display_name) ||
                        'Someone'}
                    </span>{' '}
                    {describeActivity(a)}
                    <span className="block text-xs text-subtle">
                      {fmt.dateTime(a.created_at, timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <ProjectFormDialog open={editOpen} onOpenChange={setEditOpen} project={project} />
      <TaskFormDialog
        open={taskOpen}
        onOpenChange={setTaskOpen}
        defaults={{ project_id: project.id }}
      />
      <TaskDetailDialog taskId={detail} onClose={() => setDetail(null)} />
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete “${project.name}”?`}
        description="The project is permanently deleted. Its tasks stay in the workspace without a project. Archive instead if you may need it later."
        confirmLabel="Delete project"
        typeToConfirm={project.name}
        onConfirm={async () => {
          try {
            await del.mutateAsync(project.id);
            toast.success('Project deleted');
            navigate(`${base}/projects`, { replace: true });
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted-2 p-4">
      <p className="text-2xl tracking-tight tabular">{value}</p>
      <p className="text-xs text-subtle">{label}</p>
    </div>
  );
}
