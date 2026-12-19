import { useState } from 'react';
import {
  Copy,
  Crown,
  MoreHorizontal,
  ShieldCheck,
  UserMinus,
  UserRoundPlus,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import type { WorkspaceRole } from '@/lib/supabase/types';
import { Button, IconButton } from '@/components/ui/button';
import { Avatar, Badge, Card, EmptyState, Skeleton } from '@/components/ui/misc';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/ui/confirm';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { useMemberEmails, type Member } from '@/features/workspaces/api';
import { InviteDialog } from './InviteDialog';
import {
  invitationStatus,
  useChangeRole,
  useInvitations,
  useRemoveMember,
  useRevokeInvitation,
  useTransferOwnership,
  type InvitableRole,
} from './api';

const ROLE_BADGE: Record<WorkspaceRole, string> = {
  owner: 'bg-ink text-white',
  admin: 'bg-lavender text-white',
  member: 'bg-lime text-ink',
  viewer: 'bg-muted text-text',
};

const ROLE_HELP: Record<WorkspaceRole, string> = {
  owner: 'Full control, including ownership transfer and deleting the workspace.',
  admin: 'Manages members, invitations, projects, tasks and events.',
  member: 'Creates and edits projects, tasks, comments, events and time.',
  viewer: 'Read-only access to workspace content.',
};

export default function TeamPage() {
  const { user, timezone } = useAuth();
  const { workspace, members, membersLoading, can } = useWorkspace();
  const emails = useMemberEmails(workspace.id, can.admin);
  const invitations = useInvitations(workspace.id, can.admin);
  const revoke = useRevokeInvitation(workspace.id);
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Team"
        description={`${members.length} ${members.length === 1 ? 'member' : 'members'} in ${workspace.name}. Roles are enforced by the database.`}
        actions={
          can.admin && (
            <Button size="lg" onClick={() => setInviteOpen(true)}>
              <UserRoundPlus className="h-5 w-5" aria-hidden /> Invite people
            </Button>
          )
        }
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <h2 className="sr-only">Members</h2>
          {membersLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center gap-4 px-5 py-4 sm:flex-nowrap"
                >
                  <Avatar profile={m.profile} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {m.profile?.display_name || 'Member'}{' '}
                      {m.user_id === user?.id && <span className="text-subtle">(you)</span>}
                    </p>
                    <p className="truncate text-sm text-subtle">
                      {can.admin && emails.data?.get(m.user_id)
                        ? `${emails.data.get(m.user_id)} · `
                        : ''}
                      Joined {fmt.date(m.joined_at, timezone)}
                    </p>
                  </div>
                  <Badge className={ROLE_BADGE[m.role]}>
                    {m.role === 'owner' && <Crown className="h-3 w-3" aria-hidden />}
                    {ROLE_LABEL[m.role]}
                  </Badge>
                  <MemberActions member={m} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          {can.admin && (
            <Card className="p-5">
              <h2 className="text-lg font-medium">Invitations</h2>
              {invitations.isLoading ? (
                <Skeleton className="mt-3 h-20" />
              ) : !invitations.data?.length ? (
                <EmptyState
                  className="py-6"
                  title="No invitations yet"
                  description="Create a single-use link to add someone."
                />
              ) : (
                <ul className="mt-3 space-y-2">
                  {invitations.data.slice(0, 30).map((i) => {
                    const st = invitationStatus(i);
                    return (
                      <li
                        key={i.id}
                        className="flex items-center gap-3 rounded-2xl bg-muted-2 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {i.email ?? 'Anyone with the link'}
                          </p>
                          <p className="text-xs text-subtle">
                            {ROLE_LABEL[i.role]} ·{' '}
                            {st === 'pending'
                              ? `expires ${fmt.dateTime(i.expires_at, timezone)}`
                              : st}
                          </p>
                        </div>
                        <Badge
                          className={cn(
                            st === 'pending'
                              ? 'bg-lime text-ink'
                              : st === 'accepted'
                                ? 'bg-ink text-white'
                                : 'bg-muted text-subtle-2',
                          )}
                        >
                          {st}
                        </Badge>
                        {st === 'pending' && (
                          <IconButton
                            label="Revoke invitation"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              revoke.mutate(i.id, {
                                onSuccess: () => toast.success('Invitation revoked'),
                                onError: (e) => toast.error(errorMessage(e)),
                              })
                            }
                          >
                            <Ban className="h-4 w-4" aria-hidden />
                          </IconButton>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 flex items-start gap-2 text-xs text-subtle">
                <Copy className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                Links are shown once at creation (only a hash is stored). Lost a link? Revoke it and
                create a new one.
              </p>
            </Card>
          )}
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-lg font-medium">
              <ShieldCheck className="h-5 w-5" aria-hidden /> Roles
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              {(Object.keys(ROLE_HELP) as WorkspaceRole[]).map((r) => (
                <div key={r}>
                  <dt>
                    <Badge className={ROLE_BADGE[r]}>{ROLE_LABEL[r]}</Badge>
                  </dt>
                  <dd className="mt-1 text-subtle-2">{ROLE_HELP[r]}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} />
    </>
  );
}

function MemberActions({ member }: { member: Member }) {
  const { user } = useAuth();
  const { workspace, role, can } = useWorkspace();
  const change = useChangeRole(workspace.id);
  const remove = useRemoveMember(workspace.id);
  const transfer = useTransferOwnership(workspace.id);
  const [confirm, setConfirm] = useState<'remove' | 'transfer' | null>(null);
  const self = member.user_id === user?.id;
  if (self || member.role === 'owner') return <span className="w-9" />;

  // Mirrors the database rules (private.update_member_role / remove_member).
  const assignable: InvitableRole[] =
    role === 'owner'
      ? ['admin', 'member', 'viewer']
      : role === 'admin' && member.role !== 'admin'
        ? ['member', 'viewer']
        : [];
  const canRemove =
    role === 'owner' ||
    (role === 'admin' && (member.role === 'member' || member.role === 'viewer'));
  if (!can.admin || (!assignable.length && !canRemove)) return <span className="w-9" />;
  const name = member.profile?.display_name ?? 'this member';

  return (
    <>
      <Menu
        trigger={
          <IconButton label={`Manage ${name}`} variant="ghost" size="icon-sm">
            <MoreHorizontal className="h-5 w-5" aria-hidden />
          </IconButton>
        }
      >
        {assignable.length > 0 && <MenuLabel>Change role</MenuLabel>}
        {assignable
          .filter((r) => r !== member.role)
          .map((r) => (
            <MenuItem
              key={r}
              onSelect={() =>
                change.mutate(
                  { userId: member.user_id, role: r },
                  {
                    onSuccess: () => toast.success(`${name} is now ${ROLE_LABEL[r].toLowerCase()}`),
                    onError: (e) => toast.error(errorMessage(e)),
                  },
                )
              }
            >
              Make {ROLE_LABEL[r].toLowerCase()}
            </MenuItem>
          ))}
        {role === 'owner' && (
          <>
            <MenuSeparator />
            <MenuItem icon={<Crown />} onSelect={() => setConfirm('transfer')}>
              Transfer ownership…
            </MenuItem>
          </>
        )}
        {canRemove && (
          <>
            <MenuSeparator />
            <MenuItem icon={<UserMinus />} danger onSelect={() => setConfirm('remove')}>
              Remove from workspace…
            </MenuItem>
          </>
        )}
      </Menu>
      <ConfirmDialog
        open={confirm === 'remove'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Remove ${name}?`}
        description="They lose access immediately. Their tasks become unassigned; their comments and time entries stay. They can rejoin only with a new invitation."
        confirmLabel="Remove member"
        onConfirm={async () => {
          try {
            await remove.mutateAsync(member.user_id);
            toast.success(`${name} was removed`);
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
      <ConfirmDialog
        open={confirm === 'transfer'}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Make ${name} the owner?`}
        description="They get full control, including deleting the workspace. You become an admin and can’t undo this yourself."
        confirmLabel="Transfer ownership"
        typeToConfirm={workspace.name}
        onConfirm={async () => {
          try {
            await transfer.mutateAsync(member.user_id);
            toast.success(`${name} is now the owner`);
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </>
  );
}
