import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Pencil, Play, Square, Trash2, Timer, Send, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { fmt, formatClock, formatDuration, fromLocalInput, relativeTime } from '@/lib/dates';
import { entryDurationMs } from '@/lib/analytics';
import { TASK_STATUSES } from '@/lib/validation/schemas';
import type { Task } from '@/lib/supabase/types';
import { Dialog } from '@/components/ui/dialog';
import { Button, IconButton } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/form';
import { Avatar, EmptyState, Spinner } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import {
  useActiveTimer,
  useAddTimeEntry,
  useDeleteTimeEntry,
  useStartTimer,
  useStopTimer,
  useTaskTimeEntries,
} from '@/features/time/api';
import {
  TASK_STATUS_LABEL,
  useAddComment,
  useComments,
  useDeleteComment,
  useDeleteTask,
  useTask,
  useUpdateTask,
} from './api';
import { PriorityTag, StatusChip } from './TaskBits';
import { TaskFormDialog } from './TaskFormDialog';

export function TaskDetailDialog({
  taskId,
  onClose,
}: {
  taskId: string | null;
  onClose: () => void;
}) {
  const { workspace, can, base } = useWorkspace();
  const { data: task, isLoading } = useTask(workspace.id, taskId);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteTask(workspace.id);
  const projects = useProjects(workspace.id);
  const project = task?.project_id ? projects.data?.find((p) => p.id === task.project_id) : null;

  return (
    <>
      <Dialog
        open={!!taskId}
        onOpenChange={(o) => !o && onClose()}
        title={task?.title ?? 'Task'}
        description={
          project ? (
            <>
              In{' '}
              <Link
                className="underline underline-offset-4"
                to={`${base}/projects/${project.id}`}
                onClick={onClose}
              >
                {project.name}
              </Link>
            </>
          ) : (
            'No project'
          )
        }
        size="xl"
      >
        {isLoading ? (
          <Spinner className="py-16" />
        ) : !task ? (
          <EmptyState
            title="Task not found"
            description="It may have been deleted, or you no longer have access."
          />
        ) : (
          // minmax(0, …) stops long content in one column from squeezing the other.
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-6">
              <Overview task={task} />
              <Comments task={task} />
            </div>
            <div className="min-w-0 space-y-6">
              {can.write && (
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                    <Pencil className="h-4 w-4" aria-hidden /> Edit
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-coral"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete
                  </Button>
                </div>
              )}
              <TimeTracking task={task} />
            </div>
          </div>
        )}
      </Dialog>
      {task && <TaskFormDialog open={editOpen} onOpenChange={setEditOpen} task={task} />}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete task?"
        description={
          <>
            “{task?.title}” and its comments and time entries will be permanently deleted. To keep
            history, set the status to Cancelled instead.
          </>
        }
        confirmLabel="Delete task"
        onConfirm={async () => {
          try {
            await del.mutateAsync(task!.id);
            toast.success('Task deleted');
            onClose();
          } catch (e) {
            toast.error(errorMessage(e, 'Only admins or the task creator can delete it.'));
          }
        }}
      />
    </>
  );
}

function Overview({ task }: { task: Task }) {
  const { timezone } = useAuth();
  const { workspace, memberById, can } = useWorkspace();
  const update = useUpdateTask(workspace.id);
  const assignee = task.assignee_id ? memberById.get(task.assignee_id) : null;
  const creator = task.created_by ? memberById.get(task.created_by) : null;
  const [progress, setProgress] = useState(task.progress);
  useEffect(() => setProgress(task.progress), [task.progress]);

  const patch = (p: Parameters<typeof update.mutate>[0]['patch'], msg: string) =>
    update.mutate(
      { id: task.id, patch: p },
      { onSuccess: () => toast.success(msg), onError: (e) => toast.error(errorMessage(e)) },
    );

  return (
    <section aria-label="Task details" className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <StatusChip status={task.status} />
        <PriorityTag priority={task.priority} />
      </div>
      {task.description ? (
        <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-subtle-2">
          {task.description}
        </p>
      ) : (
        <p className="text-sm text-subtle">No description.</p>
      )}
      <dl className="grid grid-cols-2 gap-4 rounded-3xl bg-muted-2 p-5 text-sm">
        <div>
          <dt className="text-subtle">Assignee</dt>
          <dd className="mt-1 flex items-center gap-2">
            {assignee ? (
              <>
                <Avatar profile={assignee.profile} size={24} />
                {assignee.profile?.display_name}
              </>
            ) : (
              'Unassigned'
            )}
          </dd>
        </div>
        <div>
          <dt className="text-subtle">Created by</dt>
          <dd className="mt-1">
            {creator?.profile?.display_name ?? (task.created_by ? 'Former member' : '—')}
          </dd>
        </div>
        <div>
          <dt className="text-subtle">Start</dt>
          <dd className="mt-1">{task.start_at ? fmt.dateTime(task.start_at, timezone) : '—'}</dd>
        </div>
        <div>
          <dt className="text-subtle">Due</dt>
          <dd className="mt-1">{task.due_at ? fmt.dateTime(task.due_at, timezone) : '—'}</dd>
        </div>
        <div>
          <dt className="text-subtle">Estimate</dt>
          <dd className="mt-1">
            {task.estimated_minutes ? formatDuration(task.estimated_minutes * 60000) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-subtle">Completed</dt>
          <dd className="mt-1">
            {task.completed_at ? fmt.dateTime(task.completed_at, timezone) : '—'}
          </dd>
        </div>
      </dl>
      {can.write && (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Status</span>
            <Select
              value={task.status}
              onChange={(e) =>
                patch({ status: e.target.value as Task['status'] }, 'Status updated')
              }
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium">Progress: {progress}%</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              disabled={task.status === 'completed'}
              onChange={(e) => setProgress(Number(e.target.value))}
              onPointerUp={() =>
                progress !== task.progress && patch({ progress }, 'Progress saved')
              }
              onKeyUp={() => progress !== task.progress && patch({ progress }, 'Progress saved')}
              className="mt-3 w-full accent-ink"
            />
          </label>
        </div>
      )}
    </section>
  );
}

function Comments({ task }: { task: Task }) {
  const { user } = useAuth();
  const { workspace, memberById, can } = useWorkspace();
  const { data, isLoading } = useComments(workspace.id, task.id);
  const add = useAddComment(workspace.id, task.id, user!.id);
  const del = useDeleteComment(workspace.id, task.id);
  const [body, setBody] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    try {
      await add.mutateAsync(text.slice(0, 5000));
      setBody('');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not post the comment.'));
    }
  };

  return (
    <section aria-labelledby="comments-title">
      <h3 id="comments-title" className="mb-3 font-medium">
        Comments
      </h3>
      {isLoading ? (
        <Spinner className="py-6" />
      ) : !data?.length ? (
        <p className="text-sm text-subtle">No comments yet.</p>
      ) : (
        <ul className="space-y-4">
          {data.map((c) => {
            const author = c.author_id ? memberById.get(c.author_id)?.profile : null;
            const mine = c.author_id === user?.id;
            return (
              <li key={c.id} className="flex gap-3">
                <Avatar
                  profile={
                    author ?? {
                      id: c.author_id ?? 'x',
                      display_name: 'Former member',
                      avatar_url: null,
                    }
                  }
                  size={32}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-medium">{author?.display_name ?? 'Former member'}</span>{' '}
                    <span className="text-subtle">{relativeTime(c.created_at)}</span>
                  </p>
                  <p className="mt-1 text-[15px] whitespace-pre-wrap text-subtle-2">{c.body}</p>
                </div>
                {(mine || can.admin) && (
                  <IconButton
                    label="Delete comment"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() =>
                      del.mutate(c.id, { onError: (e) => toast.error(errorMessage(e)) })
                    }
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {can.write ? (
        <form onSubmit={submit} className="mt-4 flex items-end gap-2">
          <label className="sr-only" htmlFor="new-comment">
            Add a comment
          </label>
          <Textarea
            id="new-comment"
            rows={2}
            value={body}
            maxLength={5000}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a comment…"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
            }}
          />
          <IconButton
            label="Post comment"
            variant="primary"
            type="submit"
            disabled={!body.trim()}
            loading={add.isPending}
          >
            <Send className="h-4 w-4" aria-hidden />
          </IconButton>
        </form>
      ) : (
        <p className="mt-4 text-sm text-subtle">Viewers can read but not comment.</p>
      )}
    </section>
  );
}

function TimeTracking({ task }: { task: Task }) {
  const { user, timezone } = useAuth();
  const { workspace, memberById, can } = useWorkspace();
  const entries = useTaskTimeEntries(workspace.id, task.id);
  const active = useActiveTimer(workspace.id, user?.id);
  const start = useStartTimer(workspace.id, user!.id);
  const stop = useStopTimer(workspace.id);
  const add = useAddTimeEntry(workspace.id, user!.id);
  const del = useDeleteTimeEntry(workspace.id);
  const [now, setNow] = useState(() => Date.now());
  const [manualOpen, setManualOpen] = useState(false);
  const [manual, setManual] = useState({ start: '', end: '', note: '' });

  const runningHere = active.data && active.data.task_id === task.id ? active.data : null;
  useEffect(() => {
    if (!runningHere) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [runningHere]);

  const total = (entries.data ?? []).reduce(
    (sum, e) => sum + (e.ended_at ? entryDurationMs(e) : 0),
    0,
  );

  const saveManual = async () => {
    const s = fromLocalInput(manual.start, timezone);
    const e = fromLocalInput(manual.end, timezone);
    if (!s || !e || e <= s) return toast.error('End must be after start.');
    if (new Date(e).getTime() - new Date(s).getTime() > 24 * 3600_000)
      return toast.error('An entry can be at most 24 hours.');
    try {
      await add.mutateAsync({
        taskId: task.id,
        startedAt: s,
        endedAt: e,
        note: manual.note.trim(),
      });
      setManual({ start: '', end: '', note: '' });
      setManualOpen(false);
      toast.success('Time logged');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <section aria-labelledby="time-title" className="rounded-3xl bg-lavender-soft p-5">
      <div className="flex items-center justify-between">
        <h3 id="time-title" className="flex items-center gap-2 font-medium">
          <Timer className="h-4 w-4" aria-hidden /> Time tracked
        </h3>
        <span className="text-lg font-medium tabular">{formatDuration(total)}</span>
      </div>
      {can.write && (
        <div className="mt-4 flex flex-wrap gap-2">
          {runningHere ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                stop.mutate(runningHere, {
                  onSuccess: () => toast.success('Timer stopped'),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
              loading={stop.isPending}
            >
              <Square className="h-3.5 w-3.5" aria-hidden /> Stop ·{' '}
              <span className="tabular">
                {formatClock(now - new Date(runningHere.started_at).getTime())}
              </span>
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              disabled={!!active.data}
              title={active.data ? 'Stop your other running timer first' : undefined}
              onClick={() =>
                start.mutate(task.id, {
                  onSuccess: () => toast.success('Timer started'),
                  onError: (e) => toast.error(errorMessage(e, (e as Error).message)),
                })
              }
              loading={start.isPending}
            >
              <Play className="h-3.5 w-3.5" aria-hidden /> Start timer
            </Button>
          )}
          <Button
            variant="light"
            size="sm"
            onClick={() => setManualOpen((o) => !o)}
            aria-expanded={manualOpen}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden /> Log time
          </Button>
        </div>
      )}
      {active.data && !runningHere && (
        <p className="mt-2 text-xs text-subtle-2">You have a timer running on another task.</p>
      )}
      {manualOpen && (
        <div className="mt-4 space-y-3 rounded-2xl bg-white p-4">
          <label className="block space-y-1 text-sm">
            <span>From</span>
            <Input
              type="datetime-local"
              value={manual.start}
              onChange={(e) => setManual({ ...manual, start: e.target.value })}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>To</span>
            <Input
              type="datetime-local"
              value={manual.end}
              onChange={(e) => setManual({ ...manual, end: e.target.value })}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Note (optional)</span>
            <Input
              value={manual.note}
              maxLength={500}
              onChange={(e) => setManual({ ...manual, note: e.target.value })}
            />
          </label>
          <Button size="sm" onClick={saveManual} loading={add.isPending}>
            Save entry
          </Button>
        </div>
      )}
      <ul className="mt-4 space-y-2">
        {(entries.data ?? []).slice(0, 8).map((e) => {
          const who = memberById.get(e.user_id)?.profile;
          return (
            <li key={e.id} className="flex items-start gap-2.5 rounded-2xl bg-white/60 p-3 text-sm">
              <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-subtle-2" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{who?.display_name ?? 'Member'}</p>
                <p className="text-xs text-subtle-2">
                  {fmt.shortDate(e.started_at, timezone)} · {fmt.time(e.started_at, timezone)}
                </p>
                {e.note && <p className="mt-1 text-[13px] break-words text-subtle-2">{e.note}</p>}
              </div>
              <span className="tabular shrink-0 font-medium">
                {e.ended_at ? formatDuration(entryDurationMs(e)) : 'running'}
              </span>
              {e.user_id === user?.id && e.ended_at && can.write && (
                <button
                  className="-mt-0.5 -mr-1 shrink-0 rounded-full p-1.5 text-subtle-2 hover:bg-white"
                  aria-label="Delete time entry"
                  onClick={() =>
                    del.mutate(e.id, { onError: (err) => toast.error(errorMessage(err)) })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          );
        })}
        {entries.data?.length === 0 && (
          <li className="text-sm text-subtle-2">No time logged on this task yet.</li>
        )}
      </ul>
    </section>
  );
}
