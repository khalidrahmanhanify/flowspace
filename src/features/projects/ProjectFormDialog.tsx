import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { PROJECT_COLORS, PROJECT_STATUSES, projectSchema } from '@/lib/validation/schemas';
import type { Project } from '@/lib/supabase/types';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { PROJECT_STATUS_LABEL, useCreateProject, useUpdateProject } from './api';
import { COLOR_SWATCH, PROJECT_ICONS, ProjectIcon } from './ProjectIcon';

type Values = z.infer<typeof projectSchema>;

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  project?: Project | null;
  onSaved?: (p: Project) => void;
}) {
  const { user } = useAuth();
  const { workspace } = useWorkspace();
  const create = useCreateProject(workspace.id);
  const update = useUpdateProject(workspace.id);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<Values>({
    resolver: zodResolver(projectSchema),
    values: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      color: project?.color ?? 'lime',
      icon: project?.icon ?? 'folder',
      status: project?.status ?? 'in_progress',
      startAt: project?.start_at ?? '',
      dueAt: project?.due_at ?? '',
    },
  });
  const color = form.watch('color');
  const icon = form.watch('icon');

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    const payload = {
      name: v.name,
      description: v.description || null,
      color: v.color,
      icon: v.icon,
      status: v.status,
      start_at: v.startAt || null,
      due_at: v.dueAt || null,
    };
    try {
      const saved = project
        ? await update.mutateAsync({ id: project.id, patch: payload })
        : await create.mutateAsync({ ...payload, created_by: user!.id });
      toast.success(project ? 'Project updated' : 'Project created');
      onOpenChange(false);
      form.reset();
      onSaved?.(saved);
    } catch (e) {
      setError(errorMessage(e, 'Could not save the project.'));
    }
  });

  const e = form.formState.errors;
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={project ? 'Edit project' : 'Create project'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" loading={form.formState.isSubmitting}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={onSubmit} noValidate className="space-y-5">
        <FormError message={error} />
        <div className="flex items-start gap-4">
          <ProjectIcon icon={icon} color={color} size={56} />
          <Field label="Project name" error={e.name?.message} className="flex-1">
            {(p) => <Input {...p} autoFocus {...form.register('name')} />}
          </Field>
        </div>
        <Field label="Description" error={e.description?.message}>
          {(p) => <Textarea {...p} rows={3} {...form.register('description')} />}
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Color</legend>
          <div className="flex flex-wrap gap-2">
            {PROJECT_COLORS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input
                  type="radio"
                  value={c}
                  className="peer sr-only"
                  {...form.register('color')}
                />
                <span
                  className={cn(
                    'block h-9 w-9 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink',
                    COLOR_SWATCH[c],
                  )}
                />
                <span className="sr-only">{c}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Icon</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(PROJECT_ICONS).map(([name, Icon]) => (
              <label key={name} className="cursor-pointer">
                <input
                  type="radio"
                  value={name}
                  className="peer sr-only"
                  {...form.register('icon')}
                />
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-muted peer-checked:bg-ink peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-ink">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="sr-only">{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Status" error={e.status?.message}>
            {(p) => (
              <Select {...p} {...form.register('status')}>
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_LABEL[s]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Start date" error={e.startAt?.message}>
            {(p) => <Input {...p} type="date" {...form.register('startAt')} />}
          </Field>
          <Field label="Due date" error={e.dueAt?.message}>
            {(p) => <Input {...p} type="date" {...form.register('dueAt')} />}
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
