import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { fromLocalInput, toLocalInput } from '@/lib/dates';
import { TASK_PRIORITIES, TASK_STATUSES, taskSchema } from '@/lib/validation/schemas';
import type { Task } from '@/lib/supabase/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import { TASK_PRIORITY_LABEL, TASK_STATUS_LABEL, useCreateTask, useUpdateTask } from './api';

type Values = z.infer<typeof taskSchema>;

export type TaskDefaults = Partial<
  Pick<Task, 'project_id' | 'assignee_id' | 'status' | 'start_at' | 'due_at'>
>;

export function TaskFormDialog({
  open,
  onOpenChange,
  task,
  defaults,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  task?: Task | null;
  defaults?: TaskDefaults;
}) {
  const { user, timezone } = useAuth();
  const { workspace, members } = useWorkspace();
  const projects = useProjects(workspace.id);
  const create = useCreateTask(workspace.id);
  const update = useUpdateTask(workspace.id);
  const [error, setError] = useState<string | null>(null);

  const src = task ?? defaults ?? {};
  const form = useForm<Values>({
    resolver: zodResolver(taskSchema),
    values: {
      title: task?.title ?? '',
      description: task?.description ?? '',
      projectId: src.project_id ?? '',
      assigneeId: src.assignee_id ?? (task ? '' : (user?.id ?? '')),
      status: src.status ?? 'todo',
      priority: task?.priority ?? 'medium',
      startAt: toLocalInput(src.start_at ?? null, timezone),
      dueAt: toLocalInput(src.due_at ?? null, timezone),
      estimatedMinutes: task?.estimated_minutes ? String(task.estimated_minutes) : '',
      progress: String(task?.progress ?? 0),
    },
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    const payload = {
      title: v.title,
      description: v.description || null,
      project_id: v.projectId || null,
      assignee_id: v.assigneeId || null,
      status: v.status,
      priority: v.priority,
      start_at: fromLocalInput(v.startAt, timezone),
      due_at: fromLocalInput(v.dueAt, timezone),
      estimated_minutes: v.estimatedMinutes ? Number(v.estimatedMinutes) : null,
      progress: Number(v.progress),
    };
    try {
      if (task) await update.mutateAsync({ id: task.id, patch: payload });
      else
        await create.mutateAsync({ ...payload, created_by: user!.id, position: Date.now() / 1000 });
      toast.success(task ? 'Task updated' : 'Task created');
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, 'Could not save the task.'));
    }
  });

  const e = form.formState.errors;
  const activeProjects = (projects.data ?? []).filter(
    (p) => !p.archived_at || p.id === task?.project_id,
  );
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={task ? 'Edit task' : 'New task'}
      description={`Times are in your timezone (${timezone}).`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" loading={form.formState.isSubmitting}>
            {task ? 'Save changes' : 'Create task'}
          </Button>
        </>
      }
    >
      <form id="task-form" onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        <Field label="Title" error={e.title?.message}>
          {(p) => <Input {...p} autoFocus {...form.register('title')} />}
        </Field>
        <Field label="Description" error={e.description?.message}>
          {(p) => <Textarea {...p} rows={3} {...form.register('description')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project" error={e.projectId?.message}>
            {(p) => (
              <Select {...p} {...form.register('projectId')}>
                <option value="">No project</option>
                {activeProjects.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Assignee" error={e.assigneeId?.message}>
            {(p) => (
              <Select {...p} {...form.register('assigneeId')}>
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.profile?.display_name || 'Member'}
                    {m.user_id === user?.id ? ' (you)' : ''} · {ROLE_LABEL[m.role]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Status" error={e.status?.message}>
            {(p) => (
              <Select {...p} {...form.register('status')}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Priority" error={e.priority?.message}>
            {(p) => (
              <Select {...p} {...form.register('priority')}>
                {TASK_PRIORITIES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_PRIORITY_LABEL[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Start" error={e.startAt?.message} hint="Places the task on the timeline.">
            {(p) => <Input {...p} type="datetime-local" {...form.register('startAt')} />}
          </Field>
          <Field label="Due" error={e.dueAt?.message}>
            {(p) => <Input {...p} type="datetime-local" {...form.register('dueAt')} />}
          </Field>
          <Field label="Estimate (minutes)" error={e.estimatedMinutes?.message}>
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                placeholder="e.g. 90"
                {...form.register('estimatedMinutes')}
              />
            )}
          </Field>
          <Field
            label="Progress (%)"
            error={e.progress?.message}
            hint="Set to 100% automatically when completed."
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                min={0}
                max={100}
                step={5}
                {...form.register('progress')}
              />
            )}
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
