import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { workspaceSchema } from '@/lib/validation/schemas';
import { browserTimezone, timezoneList } from '@/lib/dates';
import { errorMessage, uniqueSlug } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { useCreateWorkspace } from './api';
import type { Workspace } from '@/lib/supabase/types';

export function CreateWorkspaceForm({
  onCreated,
  submitLabel = 'Create workspace',
}: {
  onCreated: (ws: Workspace) => void;
  submitLabel?: string;
}) {
  const create = useCreateWorkspace();
  const [error, setError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const form = useForm<z.infer<typeof workspaceSchema>>({
    resolver: zodResolver(workspaceSchema),
    defaultValues: { name: '', slug: '', description: '', timezone: browserTimezone() },
  });
  const name = form.watch('name');
  useEffect(() => {
    if (!slugTouched) form.setValue('slug', name.trim() ? uniqueSlug(name) : '');
  }, [name, slugTouched, form]);

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const ws = await create.mutateAsync({
        name: v.name,
        slug: v.slug,
        description: v.description,
        timezone: v.timezone,
      });
      onCreated(ws);
    } catch (e) {
      setError(errorMessage(e, 'Could not create the workspace.'));
    }
  });

  const zones = timezoneList();
  const e = form.formState.errors;
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormError message={error} />
      <Field label="Workspace name" error={e.name?.message}>
        {(p) => <Input {...p} placeholder="e.g. Design studio" {...form.register('name')} />}
      </Field>
      <Field
        label="URL"
        error={e.slug?.message}
        hint={`flowspace/app/${form.watch('slug') || 'your-team'}`}
      >
        {(p) => (
          <Input {...p} {...form.register('slug', { onChange: () => setSlugTouched(true) })} />
        )}
      </Field>
      <Field label="Description (optional)" error={e.description?.message}>
        {(p) => (
          <Textarea
            {...p}
            rows={2}
            placeholder="What does this team work on?"
            {...form.register('description')}
          />
        )}
      </Field>
      <Field label="Default timezone" error={e.timezone?.message}>
        {(p) => (
          <Select {...p} {...form.register('timezone')}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
}
