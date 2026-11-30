import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, Inbox, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { relativeTime } from '@/lib/dates';
import { IconButton, Button } from '@/components/ui/button';
import { Popover } from '@/components/ui/menu';
import { Avatar, EmptyState, Spinner } from '@/components/ui/misc';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { readLocal, writeLocal } from '@/features/workspaces/api';
import type { AppNotification } from '@/lib/supabase/types';
import { describeActivity, useActivity, useMarkNotificationsRead, useNotifications } from './api';

const headerBtn = 'relative h-12 w-12 sm:h-14 sm:w-14';

function Dot() {
  return (
    <span
      className="absolute top-3 right-3 h-2.5 w-2.5 rounded-full bg-coral ring-2 ring-muted sm:top-3.5 sm:right-3.5"
      aria-hidden
    />
  );
}

export function NotificationsButton() {
  const { user } = useAuth();
  const { workspace, memberById, base } = useWorkspace();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data, isLoading } = useNotifications(workspace.id, user?.id);
  const markRead = useMarkNotificationsRead(workspace.id, user!.id);
  const unread = (data ?? []).filter((n) => !n.read_at);

  const openItem = (n: AppNotification) => {
    if (!n.read_at) markRead.mutate([n.id]);
    setOpen(false);
    if (n.entity_type === 'task' && n.entity_id) navigate(`${base}/tasks?task=${n.entity_id}`);
    else if (n.entity_type === 'event') navigate(`${base}/events`);
    else if (n.entity_type === 'member') navigate(`${base}/team`);
    else navigate(`${base}/dashboard`);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <IconButton
          label={unread.length ? `Notifications (${unread.length} unread)` : 'Notifications'}
          className={headerBtn}
        >
          <Bell className="h-[22px] w-[22px]" aria-hidden />
          {unread.length > 0 && <Dot />}
        </IconButton>
      }
    >
      <div className="flex items-center justify-between px-3 pt-2 pb-1">
        <h2 className="font-medium">Notifications</h2>
        <Button
          size="sm"
          variant="ghost"
          disabled={!unread.length}
          onClick={() => markRead.mutate('all', { onError: (e) => toast.error(errorMessage(e)) })}
        >
          <CheckCheck className="h-4 w-4" aria-hidden /> Mark all read
        </Button>
      </div>
      <div className="max-h-[60vh] overflow-y-auto">
        {isLoading ? (
          <Spinner className="py-8" />
        ) : !data?.length ? (
          <EmptyState
            icon={<Bell />}
            title="You’re all caught up"
            description="Assignments, comments and status changes will show up here."
          />
        ) : (
          <ul>
            {data.map((n) => {
              const actor = n.actor_id ? memberById.get(n.actor_id)?.profile : null;
              return (
                <li key={n.id}>
                  <button
                    onClick={() => openItem(n)}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left hover:bg-muted-2',
                      !n.read_at && 'bg-lime-soft/60',
                    )}
                  >
                    <Avatar
                      profile={
                        actor ?? {
                          id: n.actor_id ?? 'system',
                          display_name: 'Someone',
                          avatar_url: null,
                        }
                      }
                      size={34}
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="font-medium">{actor?.display_name ?? 'Someone'}</span>{' '}
                      {n.message}
                      <span className="mt-0.5 block text-xs text-subtle">
                        {relativeTime(n.created_at)}
                      </span>
                    </span>
                    {!n.read_at && (
                      <span
                        className="mt-2 h-2 w-2 shrink-0 rounded-full bg-coral"
                        aria-label="Unread"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Popover>
  );
}

const SEEN_KEY = (ws: string) => `flowspace:activity-seen:${ws}`;

/** Inbox icon → workspace activity feed (not a DM product). */
export function ActivityButton() {
  const { workspace, memberById } = useWorkspace();
  const { data, isLoading } = useActivity(workspace.id);
  const [seen, setSeen] = useState(() => readLocal<string | null>(SEEN_KEY(workspace.id), null));
  const latest = data?.[0]?.created_at;
  const hasNew = !!latest && (!seen || latest > seen);

  return (
    <Popover
      onOpenChange={(o) => {
        if (o && latest) {
          writeLocal(SEEN_KEY(workspace.id), latest);
          setSeen(latest);
        }
      }}
      trigger={
        <IconButton
          label={hasNew ? 'Activity inbox (new activity)' : 'Activity inbox'}
          className={headerBtn}
        >
          <Inbox className="h-[22px] w-[22px]" aria-hidden />
          {hasNew && <Dot />}
        </IconButton>
      }
    >
      <h2 className="px-3 pt-2 pb-1 font-medium">Workspace activity</h2>
      <div className="max-h-[60vh] overflow-y-auto">
        {isLoading ? (
          <Spinner className="py-8" />
        ) : !data?.length ? (
          <EmptyState
            icon={<Inbox />}
            title="No activity yet"
            description="Changes to projects, tasks, events and members appear here."
          />
        ) : (
          <ul className="space-y-0.5">
            {data.map((a) => {
              const actor = a.actor_id ? memberById.get(a.actor_id)?.profile : null;
              return (
                <li key={a.id} className="flex items-start gap-3 rounded-2xl px-3 py-2.5">
                  <Avatar
                    profile={
                      actor ?? {
                        id: a.actor_id ?? 'x',
                        display_name: actor === null ? 'Former member' : 'Someone',
                        avatar_url: null,
                      }
                    }
                    size={30}
                  />
                  <p className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{actor?.display_name ?? 'Someone'}</span>{' '}
                    {describeActivity(a)}
                    <span className="block text-xs text-subtle">{relativeTime(a.created_at)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Popover>
  );
}
