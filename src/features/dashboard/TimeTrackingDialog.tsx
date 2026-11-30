import { useEffect, useMemo, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { averageTimePerTrackedDay, entryDurationMs } from '@/lib/analytics';
import { fmt, formatClock, formatDuration, fromLocalInput } from '@/lib/dates';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useMyTasks, useTasks } from '@/features/tasks/api';
import {
  useActiveTimer,
  useAddTimeEntry,
  useStartTimer,
  useStopTimer,
  useTimeEntries,
} from '@/features/time/api';

export function TimeTrackingDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { user, timezone } = useAuth();
  const { workspace, can } = useWorkspace();
  const since = useMemo(() => new Date(Date.now() - 30 * 86400_000), []);
  const entries = useTimeEntries(workspace.id, since);
  const myTasks = useMyTasks(workspace.id, user?.id);
  const allTasks = useTasks(open ? workspace.id : undefined);
  const active = useActiveTimer(workspace.id, user?.id);
  const start = useStartTimer(workspace.id, user!.id);
  const stop = useStopTimer(workspace.id);
  const add = useAddTimeEntry(workspace.id, user!.id);
  const [taskId, setTaskId] = useState('');
  const [manual, setManual] = useState({ task: '', start: '', end: '' });
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!active.data || !open) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active.data, open]);

  const openTasks = (myTasks.data ?? []).filter(
    (t) => t.status !== 'completed' && t.status !== 'cancelled',
  );
  const taskTitle = new Map((allTasks.data ?? []).map((t) => [t.id, t.title]));
  const mine = (entries.data ?? []).filter((e) => e.user_id === user?.id);
  const myStats = averageTimePerTrackedDay(mine, timezone);
  const teamStats = averageTimePerTrackedDay(entries.data ?? [], timezone);

  const saveManual = async () => {
    const s = fromLocalInput(manual.start, timezone);
    const e = fromLocalInput(manual.end, timezone);
    if (!manual.task) return toast.error('Choose a task.');
    if (!s || !e || e <= s) return toast.error('End must be after start.');
    if (new Date(e).getTime() - new Date(s).getTime() > 24 * 3600_000)
      return toast.error('An entry can be at most 24 hours.');
    try {
      await add.mutateAsync({ taskId: manual.task, startedAt: s, endedAt: e });
      setManual({ task: '', start: '', end: '' });
      toast.success('Time logged');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Time tracking"
      size="lg"
      description="Average time spent = total finished time entries ÷ number of days each person tracked time (last 30 days). Running timers aren’t counted until stopped."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat
          label="Team average per tracked day"
          value={teamStats.trackedDays ? formatDuration(teamStats.averageMs) : '—'}
          sub={`${teamStats.trackedDays} person-days · ${formatDuration(teamStats.totalMs)} total`}
        />
        <Stat
          label="Your average per tracked day"
          value={myStats.trackedDays ? formatDuration(myStats.averageMs) : '—'}
          sub={`${myStats.trackedDays} days · ${formatDuration(myStats.totalMs)} total`}
        />
      </div>

      {can.write ? (
        <div className="mt-6 space-y-6">
          <section className="rounded-3xl bg-lavender-soft p-5">
            <h3 className="font-medium">Timer</h3>
            {active.data ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className="text-sm">
                  Running on <strong>{taskTitle.get(active.data.task_id) ?? 'a task'}</strong>
                  {active.data.workspace_id !== workspace.id && ' (another workspace)'} ·{' '}
                  <span className="tabular">
                    {formatClock(now - new Date(active.data.started_at).getTime())}
                  </span>
                </p>
                <Button
                  size="sm"
                  onClick={() =>
                    stop.mutate(active.data!, {
                      onSuccess: () => toast.success('Timer stopped'),
                      onError: (e) => toast.error(errorMessage(e)),
                    })
                  }
                  loading={stop.isPending}
                >
                  <Square className="h-3.5 w-3.5" aria-hidden /> Stop
                </Button>
              </div>
            ) : openTasks.length === 0 ? (
              <p className="mt-2 text-sm text-subtle-2">
                You have no open tasks assigned to you. Assign yourself a task to track time on it.
              </p>
            ) : (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <label className="min-w-56 flex-1 text-sm">
                  <span className="sr-only">Task</span>
                  <Select
                    value={taskId}
                    onChange={(e) => setTaskId(e.target.value)}
                    className="h-11 bg-white"
                  >
                    <option value="">Choose one of your tasks…</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </Select>
                </label>
                <Button
                  disabled={!taskId}
                  loading={start.isPending}
                  onClick={() =>
                    start.mutate(taskId, {
                      onSuccess: () => toast.success('Timer started'),
                      onError: (e) => toast.error(errorMessage(e, (e as Error).message)),
                    })
                  }
                >
                  <Play className="h-4 w-4" aria-hidden /> Start
                </Button>
              </div>
            )}
          </section>

          <section>
            <h3 className="font-medium">Log time manually</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Select
                value={manual.task}
                onChange={(e) => setManual({ ...manual, task: e.target.value })}
                aria-label="Task"
              >
                <option value="">Task…</option>
                {(myTasks.data ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
              <Input
                type="datetime-local"
                aria-label="From"
                value={manual.start}
                onChange={(e) => setManual({ ...manual, start: e.target.value })}
              />
              <Input
                type="datetime-local"
                aria-label="To"
                value={manual.end}
                onChange={(e) => setManual({ ...manual, end: e.target.value })}
              />
            </div>
            <Button
              className="mt-3"
              variant="secondary"
              onClick={saveManual}
              loading={add.isPending}
            >
              Save entry
            </Button>
          </section>
        </div>
      ) : (
        <p className="mt-6 text-sm text-subtle">
          Viewers can see time totals but can’t track time.
        </p>
      )}

      <section className="mt-6">
        <h3 className="font-medium">Your recent entries</h3>
        <ul className="mt-2 divide-y divide-line">
          {mine.slice(0, 10).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0 truncate">
                {taskTitle.get(e.task_id) ?? 'Task'} · {fmt.shortDate(e.started_at, timezone)}{' '}
                {fmt.time(e.started_at, timezone)}
              </span>
              <span className="tabular">
                {e.ended_at ? formatDuration(entryDurationMs(e)) : 'running'}
              </span>
            </li>
          ))}
          {mine.length === 0 && (
            <li className="py-3 text-sm text-subtle">No entries in the last 30 days.</li>
          )}
        </ul>
      </section>
    </Dialog>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-3xl bg-muted-2 p-5">
      <p className="text-sm text-subtle">{label}</p>
      <p className="mt-1 text-3xl tracking-tight tabular">{value}</p>
      <p className="mt-1 text-xs text-subtle">{sub}</p>
    </div>
  );
}
