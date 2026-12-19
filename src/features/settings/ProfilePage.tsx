import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/utils';
import { backupImage } from '@/lib/images';
import { timezoneList } from '@/lib/dates';
import { downloadFile } from '@/lib/export/csv';
import { profileSchema, resetSchema } from '@/lib/validation/schemas';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/form';
import { Avatar, Card, ImageUrlPreview } from '@/components/ui/misc';
import { ConfirmDialog } from '@/components/ui/confirm';
import { LogoPill } from '@/components/shared/Logo';
import { useAuth } from '@/features/auth/AuthProvider';

export default function ProfilePage() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const owned = useQuery({
    queryKey: ['owned-workspaces', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('owned_workspaces');
      if (error) throw error;
      return data;
    },
  });

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: profile?.display_name ?? '',
      timezone: profile?.timezone ?? 'UTC',
      avatarUrl: profile?.avatar_url ?? '',
    },
  });
  const pw = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '', confirm: '' },
  });

  const saveProfile = form.handleSubmit(async (v) => {
    setError(null);
    let avatarUrl = v.avatarUrl || null;
    if (avatarUrl) {
      try {
        const backup = await backupImage(avatarUrl);
        avatarUrl = backup.url;
        if (!backup.backedUp)
          toast.message('Saved the image as a link', {
            description: 'The image backup service isn’t available, so the original link is used.',
          });
      } catch (err) {
        return form.setError('avatarUrl', { message: errorMessage(err) }, { shouldFocus: true });
      }
    }
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: v.displayName,
        timezone: v.timezone,
        avatar_url: avatarUrl,
      })
      .eq('id', user!.id);
    if (error) return setError(errorMessage(error));
    await refreshProfile();
    qc.invalidateQueries({ queryKey: ['members'] });
    toast.success('Profile saved');
  });

  const savePassword = pw.handleSubmit(async ({ password }) => {
    setPwError(null);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setPwError(errorMessage(error, 'Could not change password.'));
    pw.reset();
    toast.success('Password changed');
  });

  /** Everything the signed-in user can see that is *about them* or *authored by them*. */
  const exportData = async () => {
    setExporting(true);
    try {
      const uid = user!.id;
      const [memberships, assigned, created, comments, time, notifications, events] =
        await Promise.all([
          supabase.from('workspace_members').select('*').eq('user_id', uid),
          supabase.from('tasks').select('*').eq('assignee_id', uid),
          supabase.from('tasks').select('*').eq('created_by', uid),
          supabase.from('task_comments').select('*').eq('author_id', uid),
          supabase.from('time_entries').select('*').eq('user_id', uid),
          supabase.from('notifications').select('*').eq('recipient_id', uid),
          supabase.from('events').select('*').eq('created_by', uid),
        ]);
      const failed = [memberships, assigned, created, comments, time, notifications, events].find(
        (r) => r.error,
      );
      if (failed?.error) throw failed.error;
      const workspaces = await supabase.from('workspaces').select('id, name, slug, created_at');
      const payload = {
        exported_at: new Date().toISOString(),
        account: { id: uid, email: user!.email, created_at: user!.created_at },
        profile,
        workspaces: workspaces.data,
        memberships: memberships.data,
        tasks_assigned_to_me: assigned.data,
        tasks_created_by_me: created.data,
        my_comments: comments.data,
        my_time_entries: time.data,
        my_notifications: notifications.data,
        events_created_by_me: events.data,
      };
      downloadFile(
        `flowspace-personal-data-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        'application/json',
      );
      toast.success('Your data export is downloading');
    } catch (e) {
      toast.error(errorMessage(e, 'Export failed.'));
    } finally {
      setExporting(false);
    }
  };

  const deleteAccount = async () => {
    const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error || data?.error) {
      toast.error(
        data?.error ??
          'Account deletion failed. Make sure the delete-account Edge Function is deployed.',
      );
      return;
    }
    await signOut();
    navigate('/', { replace: true });
    toast.success('Your account has been deleted');
  };

  const ownsWorkspaces = (owned.data?.length ?? 0) > 0;
  const e = form.formState.errors;

  return (
    <div className="min-h-dvh bg-canvas px-2 py-2 sm:px-4 sm:py-4 xl:px-[3.4vw] xl:py-[2.6vw]">
      <div className="mx-auto max-w-[1200px] rounded-[28px] bg-shell px-4 py-6 sm:rounded-[var(--radius-shell)] sm:px-10 sm:py-9">
        <header className="flex items-center justify-between gap-4">
          <Link to="/app" aria-label="Back to FlowSpace">
            <LogoPill compact />
          </Link>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back
          </Button>
        </header>
        <div className="mt-10 flex items-center gap-5">
          <Avatar profile={profile} size={72} />
          <div>
            <h1 className="text-4xl font-medium tracking-[-0.03em]">
              {profile?.display_name || 'Your profile'}
            </h1>
            <p className="text-subtle">{user?.email}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <h2 className="text-xl font-medium">Profile</h2>
            <form onSubmit={saveProfile} noValidate className="mt-5 space-y-5">
              <FormError message={error} />
              <Field label="Display name" error={e.displayName?.message}>
                {(p) => <Input {...p} {...form.register('displayName')} />}
              </Field>
              <Field
                label="Avatar image URL"
                error={e.avatarUrl?.message}
                hint="Optional https:// link. Leave empty to use initials."
              >
                {(p) => (
                  <>
                    <Input
                      {...p}
                      inputMode="url"
                      placeholder="https://…"
                      {...form.register('avatarUrl')}
                    />
                    <ImageUrlPreview
                      url={form.watch('avatarUrl')}
                      name={form.watch('displayName')}
                    />
                  </>
                )}
              </Field>
              <Field label="Timezone" error={e.timezone?.message}>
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
              <Button type="submit" loading={form.formState.isSubmitting}>
                Save profile
              </Button>
            </form>
          </Card>

          <div className="space-y-5">
            <Card className="p-6 sm:p-8">
              <h2 className="text-xl font-medium">Password</h2>
              <form onSubmit={savePassword} noValidate className="mt-5 space-y-4">
                <FormError message={pwError} />
                <Field label="New password" error={pw.formState.errors.password?.message}>
                  {(p) => (
                    <Input
                      {...p}
                      type="password"
                      autoComplete="new-password"
                      {...pw.register('password')}
                    />
                  )}
                </Field>
                <Field label="Confirm new password" error={pw.formState.errors.confirm?.message}>
                  {(p) => (
                    <Input
                      {...p}
                      type="password"
                      autoComplete="new-password"
                      {...pw.register('confirm')}
                    />
                  )}
                </Field>
                <Button type="submit" variant="secondary" loading={pw.formState.isSubmitting}>
                  Change password
                </Button>
              </form>
            </Card>
            <Card className="p-6 sm:p-8">
              <h2 className="text-xl font-medium">Your data</h2>
              <p className="mt-2 text-sm text-subtle-2">
                Download a JSON file with your profile, memberships, the tasks assigned to or
                created by you, your comments, time entries, notifications and events you created.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={exportData} loading={exporting}>
                  <Download className="h-4 w-4" aria-hidden /> Export my data
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await signOut();
                    navigate('/login');
                  }}
                >
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </Button>
              </div>
            </Card>
            <Card className="border border-coral/30 p-6 sm:p-8">
              <h2 className="text-xl font-medium text-coral">Delete account</h2>
              {ownsWorkspaces ? (
                <div className="mt-2 text-sm text-subtle-2">
                  <p>
                    You own {owned.data!.length === 1 ? 'a workspace' : 'workspaces'}. Transfer
                    ownership or delete {owned.data!.length === 1 ? 'it' : 'them'} first so no team
                    is left without an owner:
                  </p>
                  <ul className="mt-2 list-disc pl-5">
                    {owned.data!.map((w) => (
                      <li key={w.id}>
                        <Link className="underline underline-offset-4" to={`/app/${w.slug}/team`}>
                          {w.name}
                        </Link>{' '}
                        · {w.member_count} member{w.member_count === 1 ? '' : 's'}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm text-subtle-2">
                    Permanently deletes your account and profile and removes you from all
                    workspaces. Your comments remain as “Former member”; tasks assigned to you
                    become unassigned; your time entries are deleted.
                  </p>
                  <Button
                    variant="danger"
                    className="mt-4"
                    onClick={() => setDeleteOpen(true)}
                    disabled={owned.isLoading}
                  >
                    Delete my account…
                  </Button>
                </>
              )}
            </Card>
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete your account?"
        description="This is permanent and can’t be undone."
        confirmLabel="Delete account"
        typeToConfirm="DELETE"
        onConfirm={deleteAccount}
      />
    </div>
  );
}
