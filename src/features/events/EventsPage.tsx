import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Clock,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Video,
  XCircle,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, errorMessage } from '@/lib/utils';
import { dayKey, fmt } from '@/lib/dates';
import type { WorkspaceEvent } from '@/lib/supabase/types';
import { Button, IconButton } from '@/components/ui/button';
import { Avatar, Card, EmptyState, ErrorState, Skeleton } from '@/components/ui/misc';
import { Menu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { ConfirmDialog } from '@/components/ui/confirm';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWorkspace } from '@/features/workspaces/WorkspaceContext';
import { useProjects } from '@/features/projects/api';
import { useDeleteEvent, useEvents, useUpdateEvent } from './api';
import { EventFormDialog } from './EventFormDialog';

export default function EventsPage() {
  const { timezone } = useAuth();
  const { workspace, can } = useWorkspace();
  const events = useEvents(workspace.id);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceEvent | null>(null);

  const groups = useMemo(() => {
    const now = new Date();
    const list = (events.data ?? []).filter((e) =>
      tab === 'upcoming' ? new Date(e.end_at) > now : new Date(e.end_at) <= now,
    );
    if (tab === 'past') list.reverse();
    const map = new Map<string, WorkspaceEvent[]>();
    for (const e of list) {
      const k = dayKey(new Date(e.start_at), timezone);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()];
  }, [events.data, tab, timezone]);

  return (
    <>
      <PageHeader
        title="Events"
        description={`Meetings and milestones for ${workspace.name}. Shown in your timezone (${timezone}).`}
        actions={
          can.write && (
            <Button
              size="lg"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-5 w-5" aria-hidden /> New event
            </Button>
          )
        }
      />
      <div role="tablist" aria-label="Event range" className="mb-5 flex gap-2">
        {(['upcoming', 'past'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              'h-11 rounded-full px-5',
              tab === t ? 'bg-ink text-white' : 'bg-muted hover:bg-[#dfe1e0]',
            )}
          >
            {t === 'upcoming' ? 'Upcoming' : 'Past 90 days'}
          </button>
        ))}
      </div>
      {events.isLoading ? (
        <Skeleton className="h-64 rounded-[28px]" />
      ) : events.error ? (
        <ErrorState error={errorMessage(events.error)} onRetry={() => events.refetch()} />
      ) : groups.length === 0 ? (
        <Card className="py-12">
          <EmptyState
            icon={<CalendarDays />}
            title={tab === 'upcoming' ? 'Nothing scheduled' : 'No past events'}
            description={
              tab === 'upcoming'
                ? 'Schedule a meeting or milestone so the team knows what’s next.'
                : undefined
            }
            action={
              can.write && tab === 'upcoming' ? (
                <Button onClick={() => setFormOpen(true)}>
                  <Plus className="h-4 w-4" aria-hidden /> New event
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([day, list]) => (
            <section key={day} aria-labelledby={`d-${day}`}>
              <h2 id={`d-${day}`} className="mb-2 px-1 text-sm font-medium text-subtle">
                {fmt.weekdayShort(day)} · {fmt.longDay(day)}
              </h2>
              <ul className="space-y-3">
                {list.map((e) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    onEdit={() => {
                      setEditing(e);
                      setFormOpen(true);
                    }}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <EventFormDialog open={formOpen} onOpenChange={setFormOpen} event={editing} />
    </>
  );
}

function EventRow({ event: e, onEdit }: { event: WorkspaceEvent; onEdit: () => void }) {
  const { user, timezone } = useAuth();
  const { workspace, can, memberById } = useWorkspace();
  const projects = useProjects(workspace.id);
  const update = useUpdateEvent(workspace.id);
  const del = useDeleteEvent(workspace.id);
  const [confirm, setConfirm] = useState(false);
  const project = e.project_id ? projects.data?.find((p) => p.id === e.project_id) : null;
  const creator = e.created_by ? memberById.get(e.created_by)?.profile : null;
  const canManage = can.admin || (can.write && e.created_by === user?.id);
  const cancelled = !!e.cancelled_at;

  return (
    <li>
      <Card
        as="article"
        className={cn(
          'flex flex-wrap items-center gap-4 p-5 sm:flex-nowrap',
          cancelled && 'opacity-70',
        )}
      >
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-ink text-lime">
          <span className="text-sm tabular">{fmt.time(e.start_at, timezone)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={cn('truncate text-lg', cancelled && 'line-through')}>{e.title}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-subtle">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              {fmt.time(e.start_at, timezone)} – {fmt.time(e.end_at, timezone)}
            </span>
            {project && (
              <span className="rounded-full bg-lime px-2 py-0.5 text-xs text-ink">
                {project.name}
              </span>
            )}
            {cancelled && (
              <span className="rounded-full bg-coral px-2 py-0.5 text-xs text-white">
                Cancelled
              </span>
            )}
            {creator && (
              <span className="inline-flex items-center gap-1">
                <Avatar profile={creator} size={18} /> {creator.display_name}
              </span>
            )}
          </p>
          {e.description && (
            <p className="mt-2 line-clamp-2 text-sm text-subtle-2">{e.description}</p>
          )}
        </div>
        {e.meeting_url && !cancelled && (
          <Button asChild variant="secondary" size="sm">
            <a href={e.meeting_url} target="_blank" rel="noopener noreferrer">
              <Video className="h-4 w-4" aria-hidden /> Join
            </a>
          </Button>
        )}
        {canManage && (
          <Menu
            trigger={
              <IconButton label={`Actions for ${e.title}`} variant="ghost" size="icon-sm">
                <MoreHorizontal className="h-5 w-5" aria-hidden />
              </IconButton>
            }
          >
            <MenuItem icon={<Pencil />} onSelect={onEdit}>
              Edit
            </MenuItem>
            <MenuItem
              icon={cancelled ? <RotateCcw /> : <XCircle />}
              onSelect={() =>
                update.mutate(
                  {
                    id: e.id,
                    patch: { cancelled_at: cancelled ? null : new Date().toISOString() },
                  },
                  {
                    onSuccess: () =>
                      toast.success(cancelled ? 'Event restored' : 'Event cancelled'),
                    onError: (err) => toast.error(errorMessage(err)),
                  },
                )
              }
            >
              {cancelled ? 'Restore event' : 'Cancel event'}
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Trash2 />} danger onSelect={() => setConfirm(true)}>
              Delete…
            </MenuItem>
          </Menu>
        )}
      </Card>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Delete event?"
        description={`“${e.title}” will be permanently removed. Cancelling keeps it visible as cancelled instead.`}
        confirmLabel="Delete event"
        onConfirm={async () => {
          try {
            await del.mutateAsync(e.id);
            toast.success('Event deleted');
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </li>
  );
}
