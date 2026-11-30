import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Plus,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage, pluralize } from '@/lib/utils';
import { addDays, dayKey, dayRange, fmt, startOfWeek, zonedParts, type DayKey } from '@/lib/dates';
import { taskSpan, weekDays } from '@/lib/analytics';
import { downloadFile, toCsv } from '@/lib/export/csv';
import { TASK_STATUSES } from '@/lib/validation/schemas';
import type { Task, TaskStatus } from '@/lib/supabase/types';
import { Button, IconButton } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/misc';
import { Menu, MenuItem, Popover } from '@/components/ui/menu';
import { Select } from '@/components/ui/form';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import {
  TASK_PRIORITY_LABEL,
  TASK_STATUS_LABEL,
  useDeleteTask,
  useMyTasks,
} from '@/features/tasks/api';
import type { TaskDefaults } from '@/features/tasks/TaskFormDialog';
import { Timeline, buildTimeline, type TimelineView } from './Timeline';
import { StatusSummary } from './StatusSummary';

export function MyTaskCard({
  className,
  onAddTask,
  onOpenTask,
}: {
  className?: string;
  onAddTask: (d: TaskDefaults) => void;
  onOpenTask: (id: string) => void;
}) {
  const { user, timezone } = useAuth();
  const { workspace, can, base } = useWorkspace();
  const myTasks = useMyTasks(workspace.id, user?.id);
  const projects = useProjects(workspace.id);
  const del = useDeleteTask(workspace.id);
  const [now, setNow] = useState(() => Date.now());
  const today = dayKey(new Date(now), timezone);
  const [day, setDay] = useState<DayKey>(today);
  const [view, setView] = useState<TimelineView>('day');
  const [hidden, setHidden] = useState<TaskStatus[]>([]);
  const [projectId, setProjectId] = useState('');
  const [toDelete, setToDelete] = useState<Task | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(
    () =>
      (myTasks.data ?? []).filter(
        (t) => !hidden.includes(t.status) && (!projectId || t.project_id === projectId),
      ),
    [myTasks.data, hidden, projectId],
  );
  const model = useMemo(
    () => buildTimeline({ tasks: filtered, view, day, today, now, timezone }),
    [filtered, view, day, today, now, timezone],
  );
  const { ticks, items, nowPos, minWidth, scheduled } = model;
  const unscheduled = filtered.filter(
    (t) => !taskSpan(t) && t.status !== 'completed' && t.status !== 'cancelled',
  ).length;

  const exportCsv = () => {
    const projectName = new Map((projects.data ?? []).map((p) => [p.id, p.name]));
    const csv = toCsv(scheduled, [
      { header: 'Task', value: (t) => t.title },
      { header: 'Status', value: (t) => TASK_STATUS_LABEL[t.status] },
      { header: 'Progress %', value: (t) => t.progress },
      { header: 'Priority', value: (t) => TASK_PRIORITY_LABEL[t.priority] },
      {
        header: 'Project',
        value: (t) => (t.project_id ? (projectName.get(t.project_id) ?? '') : ''),
      },
      { header: `Start (${timezone})`, value: (t) => fmt.dateTime(t.start_at, timezone) },
      { header: `Due (${timezone})`, value: (t) => fmt.dateTime(t.due_at, timezone) },
    ]);
    const label = view === 'day' ? day : `week-of-${startOfWeek(day)}`;
    downloadFile(`flowspace-${workspace.slug}-my-tasks-${label}.csv`, csv);
    toast.success(`Exported ${pluralize(scheduled.length, 'task')}`);
  };

  const addNew = () => {
    const days = weekDays(day);
    const target = view === 'day' ? day : days.includes(today) ? today : days[0];
    const startHour =
      target === today ? Math.min(22, zonedParts(new Date(now), timezone).hour + 1) : 9;
    const s = new Date(dayRange(target, timezone).start.getTime() + startHour * 3600_000);
    onAddTask({
      assignee_id: user!.id,
      start_at: s.toISOString(),
      due_at: new Date(s.getTime() + 3600_000).toISOString(),
      status: 'todo',
    });
  };

  const step = (dir: 1 | -1) => setDay((d) => addDays(d, dir * (view === 'day' ? 1 : 7)));
  const weekLabel = () => {
    const ws = startOfWeek(day);
    return `${fmt.shortDate(dayRange(ws, 'UTC').start, 'UTC')} – ${fmt.longDay(addDays(ws, 6))}`;
  };
  const activeFilters = hidden.length + (projectId ? 1 : 0);

  return (
    <Card className={cn('flex flex-col p-5 xl:p-6', className)} aria-labelledby="mytask-title">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <h2
          id="mytask-title"
          className="text-[30px] leading-none font-normal tracking-tight xl:text-[34px]"
        >
          My Task
        </h2>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            className="h-11 bg-muted-2 px-5 text-[15px]"
            onClick={exportCsv}
            disabled={!scheduled.length}
          >
            <Download className="h-5 w-5" aria-hidden />{' '}
            <span className="hidden sm:inline">Download Report</span>
            <span className="sm:hidden">CSV</span>
          </Button>
          <Popover
            className="w-72 p-4"
            trigger={
              <IconButton
                label={activeFilters ? `Filter tasks (${activeFilters} active)` : 'Filter tasks'}
                className="relative h-11 w-11 bg-muted-2"
              >
                <ListFilter className="h-5 w-5" aria-hidden />
                {activeFilters > 0 && (
                  <span
                    className="absolute top-3 right-3 h-2 w-2 rounded-full bg-coral"
                    aria-hidden
                  />
                )}
              </IconButton>
            }
          >
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Show statuses</legend>
              {TASK_STATUSES.map((s) => (
                <label key={s} className="flex items-center gap-2.5 py-1 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-ink"
                    checked={!hidden.includes(s)}
                    onChange={(e) =>
                      setHidden((h) => (e.target.checked ? h.filter((x) => x !== s) : [...h, s]))
                    }
                  />
                  {TASK_STATUS_LABEL[s]}
                </label>
              ))}
            </fieldset>
            <label className="mt-3 block space-y-1.5 text-sm">
              <span className="font-medium">Project</span>
              <Select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="h-10"
              >
                <option value="">All projects</option>
                {(projects.data ?? [])
                  .filter((p) => !p.archived_at)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </label>
            {activeFilters > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="mt-3"
                onClick={() => {
                  setHidden([]);
                  setProjectId('');
                }}
              >
                Clear filters
              </Button>
            )}
          </Popover>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Button
          className={cn(
            'h-[52px] px-5 text-[17px]',
            day === today ? '' : 'bg-muted text-text hover:bg-[#dfe1e0]',
          )}
          onClick={() => setDay(today)}
          aria-pressed={day === today}
        >
          Today
        </Button>
        <div className="-mx-1 flex items-center">
          <IconButton
            label={view === 'day' ? 'Previous day' : 'Previous week'}
            variant="ghost"
            size="icon-sm"
            onClick={() => step(-1)}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </IconButton>
          <IconButton
            label={view === 'day' ? 'Next day' : 'Next week'}
            variant="ghost"
            size="icon-sm"
            onClick={() => step(1)}
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </IconButton>
        </div>
        <p className="min-w-0 truncate text-lg tracking-tight sm:text-xl" aria-live="polite">
          {view === 'day' ? fmt.longDay(day) : weekLabel()}
        </p>
        <Menu
          trigger={
            <Button variant="outline" className="ml-auto h-[52px] px-4 text-[15px]">
              <CalendarDays className="h-5 w-5" aria-hidden />{' '}
              {view === 'day' ? 'Day view' : 'Week view'}
            </Button>
          }
        >
          <MenuItem icon={view === 'day' ? <Check /> : <span />} onSelect={() => setView('day')}>
            Day view
          </MenuItem>
          <MenuItem icon={view === 'week' ? <Check /> : <span />} onSelect={() => setView('week')}>
            Week view
          </MenuItem>
        </Menu>
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col">
        {myTasks.isLoading ? (
          <Skeleton className="h-[480px] rounded-[28px]" />
        ) : (
          <Timeline
            ticks={ticks}
            items={items}
            nowPos={nowPos}
            minWidth={minWidth}
            timezone={timezone}
            canDelete={(t) => can.admin || (can.write && t.created_by === user?.id)}
            onOpen={(t) => onOpenTask(t.id)}
            onDelete={setToDelete}
            emptyHint={
              <p className="max-w-sm text-center text-sm text-subtle">
                Nothing scheduled for you{' '}
                {view === 'day' ? (day === today ? 'today' : 'on this day') : 'this week'}. Tasks
                with a start or due time assigned to you appear here.
              </p>
            }
            footer={
              <div className="flex flex-wrap items-center gap-4">
                {can.write && (
                  <Button
                    variant="secondary"
                    className="h-11 bg-muted-2 px-5 text-[15px]"
                    onClick={addNew}
                  >
                    <Plus className="h-5 w-5" aria-hidden /> Add new
                  </Button>
                )}
                {unscheduled > 0 && (
                  <Link
                    to={`${base}/tasks?view=list&assignee=me`}
                    className="text-sm text-subtle hover:text-text"
                  >
                    + {pluralize(unscheduled, 'unscheduled task')} assigned to you
                  </Link>
                )}
              </div>
            }
          />
        )}
      </div>

      <StatusSummary className="mt-5" />

      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title="Delete task?"
        description={
          <>“{toDelete?.title}” will be permanently deleted with its comments and time entries.</>
        }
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
