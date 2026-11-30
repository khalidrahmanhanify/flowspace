import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Blocks,
  Info,
  LogOut,
  MoreHorizontal,
  Settings,
  Star,
  UserRoundPlus,
  Users,
  Link2,
  CalendarDays,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { fmt } from '@/lib/dates';
import { Button, IconButton } from '@/components/ui/button';
import { AvatarStack } from '@/components/ui/misc';
import { Menu, MenuItem, MenuSeparator, Popover } from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/ui/confirm';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace, ROLE_LABEL } from '@/features/workspaces/WorkspaceContext';
import { FAVORITES_KEY, readLocal, writeLocal } from '@/features/workspaces/api';
import { invitationStatus, useInvitations, useRemoveMember } from '@/features/team/api';

export function WorkspaceHeader({ onInvite }: { onInvite: () => void }) {
  const { user, timezone } = useAuth();
  const { workspace, members, role, can, base } = useWorkspace();
  const navigate = useNavigate();
  const invitations = useInvitations(workspace.id, can.admin);
  const pending = (invitations.data ?? []).filter((i) => invitationStatus(i) === 'pending').length;
  const [favs, setFavs] = useState(() => readLocal<string[]>(FAVORITES_KEY, []));
  const isFav = favs.includes(workspace.id);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const leave = useRemoveMember(workspace.id);

  const toggleFav = () => {
    const next = isFav ? favs.filter((id) => id !== workspace.id) : [...favs, workspace.id];
    setFavs(next);
    writeLocal(FAVORITES_KEY, next);
    toast.success(isFav ? 'Removed from favourites' : 'Pinned to the top of your workspace list');
  };

  return (
    <section
      aria-label="Workspace overview"
      className="mt-8 flex flex-col gap-6 sm:mt-10 lg:flex-row lg:items-start lg:justify-between"
    >
      <div className="min-w-0">
        <div className="flex items-end gap-3">
          <h1 className="truncate text-[44px] leading-[1.05] font-medium tracking-[-0.035em] sm:text-[52px] xl:text-[60px]">
            {workspace.name}
          </h1>
          <div className="mb-1 flex shrink-0 items-center gap-1 xl:mb-2">
            <Popover
              align="start"
              className="w-72 p-4"
              trigger={
                <button
                  className="rounded-full p-1 text-subtle hover:text-text"
                  aria-label="Workspace details"
                >
                  <Info className="h-6 w-6" strokeWidth={1.6} />
                </button>
              }
            >
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-subtle">Your role</dt>
                  <dd>{ROLE_LABEL[role]}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-subtle">Members</dt>
                  <dd>{members.length}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-subtle">Timezone</dt>
                  <dd>{workspace.timezone}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-subtle">Created</dt>
                  <dd>{fmt.date(workspace.created_at, timezone)}</dd>
                </div>
              </dl>
            </Popover>
            <button
              onClick={toggleFav}
              aria-pressed={isFav}
              aria-label={isFav ? 'Unfavourite workspace' : 'Favourite workspace'}
              className="rounded-full p-1 text-subtle hover:text-text"
            >
              <Star className={cn('h-6 w-6', isFav && 'fill-lime text-ink')} strokeWidth={1.6} />
            </button>
          </div>
        </div>
        <p className="mt-2 max-w-[460px] text-[15px] leading-relaxed text-subtle-2">
          {workspace.description ||
            (can.admin ? (
              <Link to={`${base}/settings`} className="underline-offset-4 hover:underline">
                Add a short description for this workspace in settings.
              </Link>
            ) : (
              'No description yet.'
            ))}
        </p>
      </div>

      <div className="flex flex-col gap-5 lg:items-end">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <Link
            to={`${base}/team`}
            aria-label={`${members.length} members — open team`}
            className="rounded-full"
          >
            <AvatarStack
              profiles={members
                .map((m) => m.profile)
                .filter((p): p is NonNullable<typeof p> => !!p)}
              max={3}
              size={40}
              total={members.length}
              ringClass="ring-shell"
            />
          </Link>
          {can.admin && (
            <Button size="lg" className="h-12 px-6 text-[16px]" onClick={onInvite}>
              <UserRoundPlus className="h-5 w-5" aria-hidden />
              Invite{pending > 0 ? ` / ${pending}` : ''}
              {pending > 0 && <span className="sr-only"> ({pending} pending invitations)</span>}
            </Button>
          )}
          <Menu
            trigger={
              <IconButton label="Workspace actions" variant="ghost" className="h-12 w-12">
                <MoreHorizontal className="h-6 w-6 text-subtle-2" aria-hidden />
              </IconButton>
            }
          >
            <MenuItem icon={<Users />} onSelect={() => navigate(`${base}/team`)}>
              Team & invitations
            </MenuItem>
            <MenuItem icon={<CalendarDays />} onSelect={() => navigate(`${base}/events`)}>
              Events
            </MenuItem>
            <MenuItem icon={<BarChart3 />} onSelect={() => navigate(`${base}/analytics`)}>
              Analytics & reports
            </MenuItem>
            <MenuItem
              icon={<Link2 />}
              onSelect={async () => {
                try {
                  await navigator.clipboard.writeText(`${window.location.origin}${base}/dashboard`);
                  toast.success('Workspace link copied (members only)');
                } catch {
                  toast.error('Could not copy');
                }
              }}
            >
              Copy workspace link
            </MenuItem>
            {can.admin && (
              <MenuItem icon={<Settings />} onSelect={() => navigate(`${base}/settings`)}>
                Workspace settings
              </MenuItem>
            )}
            {!can.owner && (
              <>
                <MenuSeparator />
                <MenuItem icon={<LogOut />} danger onSelect={() => setLeaveOpen(true)}>
                  Leave workspace
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
        <Link
          to={`${base}/integrations`}
          className="inline-flex items-center gap-2 self-start rounded-full px-2 py-1 text-[16px] text-text hover:bg-muted lg:self-end"
        >
          <Blocks className="h-5 w-5" aria-hidden /> Integrate
          <span className="ml-1 rounded-full bg-muted px-2.5 py-0.5 text-xs text-subtle-2">
            Coming soon
          </span>
        </Link>
      </div>

      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={`Leave ${workspace.name}?`}
        description="You’ll lose access to its projects and tasks. Tasks assigned to you become unassigned. You can only rejoin with a new invitation."
        confirmLabel="Leave workspace"
        onConfirm={async () => {
          try {
            await leave.mutateAsync(user!.id);
            toast.success(`You left ${workspace.name}`);
            navigate('/app', { replace: true });
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </section>
  );
}
