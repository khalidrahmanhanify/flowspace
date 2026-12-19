import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { Link2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { profileSchema } from '@/lib/validation/schemas';
import { browserTimezone, timezoneList } from '@/lib/dates';
import { errorMessage } from '@/lib/utils';
import { backupImage } from '@/lib/images';
import { Button } from '@/components/ui/button';
import { Field, FormError, Input, Select } from '@/components/ui/form';
import { FullPageSpinner, ImageUrlPreview } from '@/components/ui/misc';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { useAuth } from '@/features/auth/AuthProvider';
import { safeNext } from '@/features/auth/guards';
import { CreateWorkspaceForm } from '@/features/workspaces/CreateWorkspaceForm';
import { useMyWorkspaces } from '@/features/workspaces/api';

export default function OnboardingPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(params.get('next'));
  const workspaces = useMyWorkspaces();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'profile' | 'workspace'>(
    profile?.onboarded_at ? 'workspace' : 'profile',
  );

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: profile?.display_name ?? '',
      timezone:
        profile?.timezone && profile.timezone !== 'UTC' ? profile.timezone : browserTimezone(),
      avatarUrl: profile?.avatar_url ?? '',
    },
  });

  if (!user || workspaces.isLoading) return <FullPageSpinner />;

  // Coming from an invitation (or already set up with a workspace): finish onboarding and go there.
  const goingToInvite = next.startsWith('/invite/');
  if (profile?.onboarded_at && (goingToInvite || (workspaces.data?.length ?? 0) > 0)) {
    return <Navigate to={next} replace />;
  }

  const saveProfile = form.handleSubmit(async (v) => {
    setError(null);
    let avatarUrl = v.avatarUrl || null;
    if (avatarUrl) {
      try {
        avatarUrl = (await backupImage(avatarUrl)).url;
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
        onboarded_at: new Date().toISOString(),
      })
      .eq('id', user.id);
    if (error) return setError(errorMessage(error, 'Could not save your profile.'));
    await refreshProfile();
    if (goingToInvite || (workspaces.data?.length ?? 0) > 0) navigate(next, { replace: true });
    else setStep('workspace');
  });

  if (step === 'profile') {
    return (
      <AuthLayout title="Set up your profile" subtitle="This is how teammates will see you.">
        <form onSubmit={saveProfile} noValidate className="space-y-5">
          <FormError message={error} />
          <Field label="Display name" error={form.formState.errors.displayName?.message}>
            {(p) => <Input {...p} autoComplete="name" {...form.register('displayName')} />}
          </Field>
          <Field
            label="Avatar image URL (optional)"
            error={form.formState.errors.avatarUrl?.message}
            hint="An https:// link to a square image. Initials are used otherwise."
          >
            {(p) => (
              <>
                <Input
                  {...p}
                  inputMode="url"
                  placeholder="https://…"
                  {...form.register('avatarUrl')}
                />
                <ImageUrlPreview url={form.watch('avatarUrl')} name={form.watch('displayName')} />
              </>
            )}
          </Field>
          <Field
            label="Your timezone"
            error={form.formState.errors.timezone?.message}
            hint="Times on your timeline and calendar use this timezone."
          >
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
          <Button type="submit" size="lg" className="w-full" loading={form.formState.isSubmitting}>
            Continue
          </Button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your first workspace"
      subtitle="A workspace holds a team’s projects, tasks and members. You can create or join more later."
      footer={
        <p className="flex items-start gap-2">
          <Link2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          Joining a team instead? Open the invitation link you were sent while signed in.
        </p>
      }
    >
      <CreateWorkspaceForm
        onCreated={(ws) => navigate(`/app/${ws.slug}/dashboard`, { replace: true })}
      />
    </AuthLayout>
  );
}
