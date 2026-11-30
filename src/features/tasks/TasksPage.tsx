import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Columns3,
  List,
  Plus,
  Search,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage, pluralize } from '@/lib/utils';
import { addDays, dayKey, fmt } from '@/lib/dates';
import { downloadFile, toCsv } from '@/lib/export/csv';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/lib/validation/schemas';
import type { Task, TaskPriority, TaskStatus } from '@/lib/supabase/types';
import { Button, IconButton } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { Avatar, Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import { Timeline, buildTimeline, type TimelineView } from '@/features/dashboard/Timeline';
import {
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  useDeleteTask,
  useTasks,
  useUpdateTask,
} from './api';
import { KanbanBoard } from './KanbanBoard';
import { TaskFormDialog, type TaskDefaults } from './TaskFormDialog';
import { TaskDetailDialog } from './TaskDetailDialog';
import { PriorityTag, StatusChip } from './TaskBits';
import { ConfirmDialog } from '@/components/ui/confirm';

type View = 'board' | 'list' | 'timeline';
const PRIORITY_RANK: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export default function TasksPage() {
  const { user, timezone } = useAuth();
  const { workspace, members, memberById, can } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const view = (
    ['board', 'list', 'timeline'].includes(params.get('view') ?? '') ? params.get('view') : 'board'
  ) as View;
  const openId = params.get('task');
  const tasks = useTasks(workspace.id);
  const projects = useProjects(workspace.id);
  const [q, setQ] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assignee, setAssignee] = useState(params.get('assignee') ?? '');
  const [priority, setPriority] = useState<'' | TaskPriority>('');
  const [defaults, setDefaults] = useState<TaskDefaults | null>(null);

  const setParam = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (tasks.data ?? []).filter((t) => {
      if (
        needle &&
        !t.title.toLowerCase().includes(needle) &&
        !(t.description ?? '').toLowerCase().includes(needle)
      )
        return false;
      if (projectId && t.project_id !== projectId) return false;
      if (priority && t.priority !== priority) return false;
      if (assignee === 'me' && t.assignee_id !== user?.id) return false;
      if (assignee === 'none' && t.assignee_id) return false;
      if (assignee && !['me', 'none'].includes(assignee) && t.assignee_id !== assignee)
        return false;
      return true;
    });
  }, [tasks.data, q, projectId, priority, assignee, user?.id]);

  const exportCsv = () => {
    const pName = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
    const csv = toCsv(filtered, [
      { header: 'Task', value: (t) => t.title },
      { header: 'Description', value: (t) => t.description ?? '' },
      { header: 'Status', value: (t) => TASK_STATUS_LABEL[t.status] },
      { header: 'Priority', value: (t) => TASK_PRIORITY_LABEL[t.priority] },
      { header: 'Progress %', value: (t) => t.progress },
      { header: 'Project', value: (t) => (t.project_id ? (pName.get(t.project_id) ?? '') : '') },
      {
        header: 'Assignee',
        value: (t) =>
          t.assignee_id ? (memberById.get(t.assignee_id)?.profile?.display_name ?? '') : '',
      },
      { header: `Start (${timezone})`, value: (t) => fmt.dateTime(t.start_at, timezone) },
      { header: `Due (${timezone})`, value: (t) => fmt.dateTime(t.due_at, timezone) },
      { header: `Completed (${timezone})`, value: (t) => fmt.dateTime(t.completed_at, timezone) },
      { header: 'Estimate (min)', value: (t) => t.estimated_minutes ?? '' },
    ]);
    downloadFile(`flowspace-${workspace.slug}-tasks-${dayKey(new Date(), timezone)}.csv`, csv);
    toast.success(`Exported ${pluralize(filtered.length, 'task')}`);
  };

  return (
    <>
      <PageHeader
        title="Tasks"
        description="Plan, assign and move work. Drag cards between columns, or use the keyboard: focus a card, press Space, arrow keys, Space."
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={!filtered.length}>
              <Download className="h-4 w-4" aria-hidden /> Export CSV
            </Button>
            {can.write && (
              <Button size="lg" onClick={() => setDefaults({ assignee_id: user!.id })}>
                <Plus className="h-5 w-5" aria-hidden /> New task
              </Button>
            )}
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Task views"
          className="flex shrink-0 gap-1.5 rounded-full bg-muted p-1.5"
        >
          {(
            [
              ['board', 'Board', Columns3],
              ['list', 'List', List],
              ['timeline', 'Timeline', CalendarRange],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setParam('view', v === 'board' ? null : v)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm',
                view === v ? 'bg-ink text-white' : 'hover:bg-white/60',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
        <div className="grid flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-subtle"
              aria-hidden
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filter tasks…"
              className="h-11 pl-10"
              aria-label="Filter tasks by text"
            />
          </div>
          <Select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="h-11"
            aria-label="Filter by project"
          >
            <option value="">All projects</option>
            {(projects.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.archived_at ? ' (archived)' : ''}
              </option>
            ))}
          </Select>
          <Select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="h-11"
            aria-label="Filter by assignee"
          >
            <option value="">Everyone</option>
            <option value="me">Assigned to me</option>
            <option value="none">Unassigned</option>
            {members.map((m) => (
              <option key={m.user_id} value={m.user_id}>
                {m.profile?.display_name ?? 'Member'}
              </option>
            ))}
          </Select>
          <Select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority | '')}
            className="h-11"
            aria-label="Filter by priority"
          >
            <option value="">Any priority</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {tasks.isLoading ? (
        <div className="flex gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-80 w-[290px] rounded-[26px]" />
          ))}
        </div>
      ) : tasks.error ? (
        <ErrorState error={errorMessage(tasks.error)} onRetry={() => tasks.refetch()} />
      ) : (tasks.data?.length ?? 0) === 0 ? (
        <Card className="py-12">
          <EmptyState
            icon={<Columns3 />}
            title="No tasks yet"
            description="Create your first task — it’ll show up on the board, list and timeline."
            action={
              can.write ? (
                <Button onClick={() => setDefaults({ assignee_id: user!.id })}>
                  <Plus className="h-4 w-4" aria-hidden /> New task
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : view === 'board' ? (
        <KanbanBoard
          tasks={filtered}
          projects={projects.data ?? []}
          onOpen={(id) => setParam('task', id)}
          onAdd={(status) => setDefaults({ status, assignee_id: user!.id })}
        />
      ) : view === 'list' ? (
        <TaskTable tasks={filtered} onOpen={(id) => setParam('task', id)} />
      ) : (
        <WorkspaceTimeline tasks={filtered} onOpen={(id) => setParam('task', id)} />
      )}

      <TaskFormDialog
        open={!!defaults}
        onOpenChange={(o) => !o && setDefaults(null)}
        defaults={defaults ?? undefined}
      />
      <TaskDetailDialog taskId={openId} onClose={() => setParam('task', null)} />
    </>
  );
}

type SortKey = 'due' | 'priority' | 'updated' | 'title';

function TaskTable({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const { timezone } = useAuth();
  const { workspace, memberById, can } = useWorkspace();
  const projects = useProjects(workspace.id);
  const update = useUpdateTask(workspace.id);
  const [sort, setSort] = useState<SortKey>('due');
  const pName = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
  const sorted = [...tasks].sort((a, b) => {
    if (sort === 'priority') return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (sort === 'updated') return b.updated_at.localeCompare(a.updated_at);
    if (sort === 'title') return a.title.localeCompare(b.title);
    return (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999');
  });

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-end gap-2 border-b border-line px-5 py-3 text-sm">
        <label htmlFor="task-sort" className="text-subtle">
          Sort by
        </label>
        <select
          id="task-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="rounded-full bg-muted px-3 py-1.5"
        >
          <option value="due">Due date</option>
          <option value="priority">Priority</option>
          <option value="updated">Recently updated</option>
          <option value="title">Title</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="text-subtle">
            <tr className="border-b border-line">
              <th scope="col" className="px-5 py-3 font-normal">
                Task
              </th>
              <th scope="col" className="px-3 py-3 font-normal">
                Status
              </th>
              <th scope="col" className="px-3 py-3 font-normal">
                Priority
              </th>
              <th scope="col" className="px-3 py-3 font-normal">
                Assignee
              </th>
              <th scope="col" className="px-3 py-3 font-normal">
                Project
              </th>
              <th scope="col" className="px-3 py-3 font-normal">
                Due
              </th>
              <th scope="col" className="px-5 py-3 text-right font-normal">
                Progress
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const a = t.assignee_id ? memberById.get(t.assignee_id)?.profile : null;
              return (
                <tr key={t.id} className="border-b border-line last:border-0 hover:bg-muted-2">
                  <td className="max-w-[320px] px-5 py-3">
                    <button
                      onClick={() => onOpen(t.id)}
                      className="truncate text-left font-medium hover:underline"
                    >
                      {t.title}
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    {can.write ? (
                      <select
                        aria-label={`Status of ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          update.mutate(
                            { id: t.id, patch: { status: e.target.value as TaskStatus } },
                            { onError: (err) => toast.error(errorMessage(err)) },
                          )
                        }
                        className="rounded-full bg-muted px-2.5 py-1 text-xs"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {TASK_STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <StatusChip status={t.status} />
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <PriorityTag priority={t.priority} />
                  </td>
                  <td className="px-3 py-3">
                    {a ? (
                      <span className="flex items-center gap-2">
                        <Avatar profile={a} size={24} />
                        {a.display_name}
                      </span>
                    ) : (
                      <span className="text-subtle">Unassigned</span>
                    )}
                  </td>
                  <td className="max-w-[180px] truncate px-3 py-3 text-subtle-2">
                    {t.project_id ? pName.get(t.project_id) : '—'}
                  </td>
                  <td
                    className={cn(
                      'px-3 py-3 whitespace-nowrap',
                      t.due_at && t.status !== 'completed' && new Date(t.due_at) < new Date()
                        ? 'text-coral'
                        : 'text-subtle-2',
                    )}
                  >
                    {t.due_at ? fmt.dateTime(t.due_at, timezone) : '—'}
                  </td>
                  <td className="px-5 py-3 text-right tabular">
                    {t.status === 'cancelled' ? '—' : `${t.progress}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {sorted.length === 0 && (
          <p className="px-5 py-10 text-center text-subtle">No tasks match these filters.</p>
        )}
      </div>
    </Card>
  );
}

function WorkspaceTimeline({ tasks, onOpen }: { tasks: Task[]; onOpen: (id: string) => void }) {
  const { user, timezone } = useAuth();
  const { workspace, can } = useWorkspace();
  const del = useDeleteTask(workspace.id);
  const [now] = useState(() => Date.now());
  const today = dayKey(new Date(now), timezone);
  const [day, setDay] = useState(today);
  const [view, setView] = useState<TimelineView>('week');
  const [toDelete, setToDelete] = useState<Task | null>(null);
  const model = useMemo(
    () => buildTimeline({ tasks, view, day, today, now, timezone }),
    [tasks, view, day, today, now, timezone],
  );

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant={day === today ? 'primary' : 'secondary'} onClick={() => setDay(today)}>
          Today
        </Button>
        <IconButton
          label="Previous"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDay(addDays(day, view === 'day' ? -1 : -7))}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </IconButton>
        <IconButton
          label="Next"
          variant="ghost"
          size="icon-sm"
          onClick={() => setDay(addDays(day, view === 'day' ? 1 : 7))}
        >
          <ChevronRight className="h-5 w-5" aria-hidden />
        </IconButton>
        <p className="text-lg" aria-live="polite">
          {fmt.longDay(day)}
        </p>
        <div className="ml-auto flex gap-1 rounded-full bg-muted p-1">
          {(['day', 'week'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm',
                view === v ? 'bg-ink text-white' : '',
              )}
            >
              {v === 'day' ? 'Day' : 'Week'}
            </button>
          ))}
        </div>
      </div>
      <Timeline
        {...model}
        timezone={timezone}
        canDelete={(t) => can.admin || (can.write && t.created_by === user?.id)}
        onOpen={(t) => onOpen(t.id)}
        onDelete={setToDelete}
        emptyHint={
          <p className="text-sm text-subtle">
            No scheduled tasks in this {view}. Give tasks a start or due time to place them here.
          </p>
        }
      />
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete task?"
        description={<>“{toDelete?.title}” will be permanently deleted.</>}
        confirmLabel="Delete task"
        onConfirm={async () => {
          try {
            await del.mutateAsync(toDelete!.id);
            toast.success('Task deleted');
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </Card>
  );
}
