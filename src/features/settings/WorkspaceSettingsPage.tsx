import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/utils';
import { timezoneList } from '@/lib/dates';
import { workspaceSchema } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select, Textarea } from '@/components/ui/form';
import { Card } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/confirm';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { useDeleteWorkspace, useUpdateWorkspace } from '@/features/workspaces/api';
import { useRemoveMember } from '@/features/team/api';

export default function WorkspaceSettingsPage() {
  const { user } = useAuth();
  const { workspace, role, can, base } = useWorkspace();
  const navigate = useNavigate();
  const update = useUpdateWorkspace(workspace.id);
  const del = useDeleteWorkspace();
  const leave = useRemoveMember(workspace.id);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'leave' | null>(null);

  const form = useForm<z.infer<typeof workspaceSchema>>({
    resolver: zodResolver(workspaceSchema),
    values: {
      name: workspace.name,
      slug: workspace.slug,
      description: workspace.description ?? '',
      timezone: workspace.timezone,
    },
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const saved = await update.mutateAsync({
        name: v.name,
        slug: v.slug,
        description: v.description || null,
        timezone: v.timezone,
      });
      toast.success('Workspace updated');
      if (saved.slug !== workspace.slug) navigate(`/app/${saved.slug}/settings`, { replace: true });
    } catch (e) {
      setError(errorMessage(e, 'Could not save settings.'));
    }
  });

  const e = form.formState.errors;
  return (
    <>
      <PageHeader
        title="Settings"
        description={`Workspace settings for ${workspace.name}. Your role: ${ROLE_LABEL[role]}.`}
        actions={
          <Button asChild variant="secondary">
            <Link to="/app/profile">Personal profile & account</Link>
          </Button>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="p-6 sm:p-8">
          <h2 className="text-xl font-medium">General</h2>
          {!can.admin && (
            <p className="mt-2 text-sm text-subtle">
              Only owners and admins can change these settings.
            </p>
          )}
          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
            <FormError message={error} />
            <fieldset disabled={!can.admin} className="space-y-5">
              <Field label="Name" error={e.name?.message}>
                {(p) => <Input {...p} {...form.register('name')} />}
              </Field>
              <Field
                label="URL slug"
                error={e.slug?.message}
                hint="Changing it breaks old links to this workspace (invitation links keep working)."
              >
                {(p) => <Input {...p} {...form.register('slug')} />}
              </Field>
              <Field label="Description" error={e.description?.message}>
                {(p) => <Textarea {...p} rows={3} {...form.register('description')} />}
              </Field>
              <Field label="Default timezone" error={e.timezone?.message}>
                {(p) => (
                  <Select {...p} {...form.register('timezone')}>
                    {timezoneList().map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              {can.admin && (
                <Button type="submit" loading={form.formState.isSubmitting}>
                  Save changes
                </Button>
              )}
            </fieldset>
          </form>
        </Card>

        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="text-lg font-medium">Members & ownership</h2>
            <p className="mt-2 text-sm text-subtle-2">
              Invite people, change roles and transfer ownership from the Team page.
            </p>
            <Button asChild variant="secondary" className="mt-4">
              <Link to={`${base}/team`}>Manage team</Link>
            </Button>
          </Card>
          <Card className="border border-coral/30 p-6">
            <h2 className="text-lg font-medium text-coral">Danger zone</h2>
            {can.owner ? (
              <>
                <p className="mt-2 text-sm text-subtle-2">
                  Deleting the workspace permanently removes all of its projects, tasks, comments,
                  events, time entries and notifications for every member. This can’t be undone.
                  Export anything you need first.
                </p>
                <Button variant="danger" className="mt-4" onClick={() => setConfirm('delete')}>
                  Delete workspace…
                </Button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-subtle-2">
                  Leaving removes your access. Only the owner can delete the workspace.
                </p>
                <Button variant="danger" className="mt-4" onClick={() => setConfirm('leave')}>
                  Leave workspace…
                </Button>
              </>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === 'delete'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Delete ${workspace.name}?`}
        description="All workspace data will be permanently deleted for everyone."
        confirmLabel="Delete forever"
        typeToConfirm={workspace.name}
        onConfirm={async () => {
          try {
            await del.mutateAsync(workspace.id);
            toast.success('Workspace deleted');
            navigate('/app', { replace: true });
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
      <ConfirmDialog
        open={confirm === 'leave'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Leave ${workspace.name}?`}
        description="You’ll need a new invitation to come back."
        confirmLabel="Leave workspace"
        onConfirm={async () => {
          try {
            await leave.mutateAsync(user!.id);
            navigate('/app', { replace: true });
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </>
  );
}
