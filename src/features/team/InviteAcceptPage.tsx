import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, ShieldAlert, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { FormError } from '@/components/ui/form';
import { Spinner } from '@/components/ui/misc';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { useAuth } from '@/features/auth/AuthProvider';
import { ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';

export default function InviteAcceptPage() {
  const { token = '' } = useParams();
  const { user, loading, timezone, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const here = `/invite/${encodeURIComponent(token)}`;

  const preview = useQuery({
    queryKey: ['invitation', token, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_invitation', { p_token: token });
      if (error) throw error;
      return data[0];
    },
  });

  if (loading) {
    return (
      <AuthLayout title="Invitation">
        <Spinner className="justify-start" />
      </AuthLayout>
    );
  }

  if (!user) {
    return (
      <AuthLayout
        title="You’ve been invited to FlowSpace"
        subtitle="Sign in or create an account to view and accept this invitation."
      >
        <div className="flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link to={`/signup?next=${encodeURIComponent(here)}`}>Create account</Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link to={`/login?next=${encodeURIComponent(here)}`}>Sign in</Link>
          </Button>
        </div>
        <p className="mt-6 text-sm text-subtle">
          Use the same email address the invitation was sent to. Invitation links are single-use and
          expire.
        </p>
      </AuthLayout>
    );
  }

  if (preview.isLoading) {
    return (
      <AuthLayout title="Checking invitation…">
        <Spinner className="justify-start" />
      </AuthLayout>
    );
  }

  const inv = preview.data;
  if (preview.error || !inv || inv.status === 'invalid') {
    return (
      <Problem
        icon={<ShieldAlert />}
        title="Invalid invitation"
        body="This link isn’t valid. Check that you copied the whole link, or ask for a new invitation."
      />
    );
  }
  if (inv.already_member && inv.workspace_slug) {
    return (
      <Problem
        icon={<CheckCircle2 />}
        title={`You’re already in ${inv.workspace_name}`}
        body="No need to accept again."
        action={
          <Button asChild>
            <Link to={`/app/${inv.workspace_slug}/dashboard`}>Open workspace</Link>
          </Button>
        }
      />
    );
  }
  if (inv.status === 'revoked')
    return (
      <Problem
        icon={<ShieldAlert />}
        title="Invitation revoked"
        body="This invitation was revoked by a workspace admin. Ask them for a new link."
      />
    );
  if (inv.status === 'accepted')
    return (
      <Problem
        icon={<ShieldAlert />}
        title="Invitation already used"
        body="Each invitation link can only be used once. Ask for a new invitation if you still need access."
      />
    );
  if (inv.status === 'expired')
    return (
      <Problem
        icon={<Clock />}
        title="Invitation expired"
        body="This invitation has expired. Ask a workspace admin to send you a new one."
      />
    );
  if (!inv.email_matches) {
    return (
      <Problem
        icon={<ShieldAlert />}
        title="Different account"
        body={`This invitation was sent to ${inv.email_hint}. You’re signed in as ${user.email}. Sign in with the invited address to accept it.`}
        action={
          <Button
            variant="secondary"
            onClick={async () => {
              await signOut();
              navigate(`/login?next=${encodeURIComponent(here)}`);
            }}
          >
            Switch account
          </Button>
        }
      />
    );
  }

  const accept = async () => {
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc('accept_invitation', { p_token: token });
    setBusy(false);
    if (error) return setError(errorMessage(error, 'Could not accept the invitation.'));
    await qc.invalidateQueries({ queryKey: ['workspaces'] });
    navigate(`/app/${data}/dashboard`, { replace: true });
  };

  return (
    <AuthLayout
      title={`Join ${inv.workspace_name}`}
      subtitle={
        inv.inviter_name
          ? `${inv.inviter_name} invited you to collaborate.`
          : 'You’ve been invited to collaborate.'
      }
    >
      <div className="flex items-center gap-4 rounded-3xl bg-surface p-5">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime">
          <Users className="h-5 w-5" aria-hidden />
        </span>
        <div className="text-sm">
          <p className="font-medium text-text">Role: {inv.role ? ROLE_LABEL[inv.role] : '—'}</p>
          <p className="text-subtle">Expires {fmt.dateTime(inv.expires_at, timezone)}</p>
        </div>
      </div>
      <FormError message={error} />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" onClick={accept} loading={busy}>
          Accept invitation
        </Button>
        <Button size="lg" variant="secondary" asChild>
          <Link to="/app">Not now</Link>
        </Button>
      </div>
    </AuthLayout>
  );
}

function Problem({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <AuthLayout title={title}>
      <div className="flex items-start gap-4 rounded-3xl bg-surface p-5">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-muted [&>svg]:h-5 [&>svg]:w-5"
          aria-hidden
        >
          {icon}
        </span>
        <p className="text-sm text-subtle-2">{body}</p>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        {action}
        <Button asChild variant="secondary">
          <Link to="/app">Go to my workspaces</Link>
        </Button>
      </div>
    </AuthLayout>
  );
}
