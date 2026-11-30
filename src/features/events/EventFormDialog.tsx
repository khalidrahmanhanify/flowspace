import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { fromLocalInput, toLocalInput } from '@/lib/dates';
import { eventSchema } from '@/lib/validation/schemas';
import type { WorkspaceEvent } from '@/lib/supabase/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import { useCreateEvent, useUpdateEvent } from './api';

type Values = z.infer<typeof eventSchema>;

function nextHalfHour() {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return d;
}

export function EventFormDialog({
  open,
  onOpenChange,
  event,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  event?: WorkspaceEvent | null;
}) {
  const { user, timezone } = useAuth();
  const { workspace } = useWorkspace();
  const projects = useProjects(workspace.id);
  const create = useCreateEvent(workspace.id);
  const update = useUpdateEvent(workspace.id);
  const [error, setError] = useState<string | null>(null);
  const start = event ? event.start_at : nextHalfHour().toISOString();
  const end = event ? event.end_at : new Date(new Date(start).getTime() + 30 * 60000).toISOString();

  const form = useForm<Values>({
    resolver: zodResolver(eventSchema),
    values: {
      title: event?.title ?? '',
      description: event?.description ?? '',
      projectId: event?.project_id ?? '',
      startAt: toLocalInput(start, timezone),
      endAt: toLocalInput(end, timezone),
      meetingUrl: event?.meeting_url ?? '',
    },
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    const payload = {
      title: v.title,
      description: v.description || null,
      project_id: v.projectId || null,
      start_at: fromLocalInput(v.startAt, timezone)!,
      end_at: fromLocalInput(v.endAt, timezone)!,
      timezone,
      meeting_url: v.meetingUrl || null,
    };
    try {
      if (event) await update.mutateAsync({ id: event.id, patch: payload });
      else await create.mutateAsync({ ...payload, created_by: user!.id });
      toast.success(event ? 'Event updated' : 'Event scheduled');
      onOpenChange(false);
    } catch (e) {
      setError(errorMessage(e, 'Could not save the event.'));
    }
  });

  const e = form.formState.errors;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={event ? 'Edit event' : 'New event'}
      description={`Times are in your timezone (${timezone}). Everyone in the workspace is notified about new events.`}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" loading={form.formState.isSubmitting}>
            {event ? 'Save changes' : 'Schedule event'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        <Field label="Title" error={e.title?.message}>
          {(p) => (
            <Input {...p} autoFocus placeholder="e.g. Sprint review" {...form.register('title')} />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts" error={e.startAt?.message}>
            {(p) => <Input {...p} type="datetime-local" {...form.register('startAt')} />}
          </Field>
          <Field label="Ends" error={e.endAt?.message}>
            {(p) => <Input {...p} type="datetime-local" {...form.register('endAt')} />}
          </Field>
        </div>
        <Field label="Project (optional)" error={e.projectId?.message}>
          {(p) => (
            <Select {...p} {...form.register('projectId')}>
              <option value="">No project</option>
              {(projects.data ?? [])
                .filter((x) => !x.archived_at)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </Select>
          )}
        </Field>
        <Field
          label="Meeting link (optional)"
          error={e.meetingUrl?.message}
          hint="Any https:// video-call link. Shown as “Join meeting”."
        >
          {(p) => (
            <Input
              {...p}
              inputMode="url"
              placeholder="https://…"
              {...form.register('meetingUrl')}
            />
          )}
        </Field>
        <Field label="Description (optional)" error={e.description?.message}>
          {(p) => <Textarea {...p} rows={3} {...form.register('description')} />}
        </Field>
      </form>
    </Dialog>
  );
}
