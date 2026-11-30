import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { ActivityLog, AppNotification } from '@/lib/supabase/types';

export function useNotifications(workspaceId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ['notifications', workspaceId, userId],
    enabled: !!workspaceId && !!userId,
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .eq('recipient_id', userId!)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });
}

export function useMarkNotificationsRead(workspaceId: string, userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[] | 'all') => {
      let q = supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('workspace_id', workspaceId)
        .eq('recipient_id', userId)
        .is('read_at', null);
      if (ids !== 'all') q = q.in('id', ids);
      const { error } = await q;
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['notifications', workspaceId] }),
  });
}

export function useActivity(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['activity', workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<ActivityLog[]> => {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .order('created_at', { ascending: false })
        .limit(40);
      if (error) throw error;
      return data;
    },
  });
}

export function describeActivity(a: ActivityLog): string {
  const m = a.metadata as Record<string, string | undefined>;
  const name = m.title ?? m.name;
  const q = name ? `“${name}”` : '';
  switch (a.action) {
    case 'workspace.created':
      return 'created the workspace';
    case 'workspace.ownership_transferred':
      return 'transferred workspace ownership';
    case 'task.created':
      return `created task ${q}`;
    case 'task.deleted':
      return `deleted task ${q}`;
    case 'task.status_changed':
      return `moved ${q} to ${(m.to ?? '').replace('_', ' ')}`;
    case 'project.created':
      return `created project ${q}`;
    case 'project.archived':
      return `archived project ${q}`;
    case 'project.restored':
      return `restored project ${q}`;
    case 'project.status_changed':
      return `set ${q} to ${(m.to ?? '').replace('_', ' ')}`;
    case 'event.created':
      return `scheduled ${q}`;
    case 'member.joined':
      return `joined as ${m.role ?? 'member'}`;
    case 'member.left':
      return 'left the workspace';
    case 'member.removed':
      return 'removed a member';
    case 'member.role_changed':
      return `changed a role to ${m.to ?? ''}`;
    case 'invitation.created':
      return `created a ${m.role ?? ''} invitation`;
    case 'invitation.revoked':
      return 'revoked an invitation';
    default:
      return a.action.replace('.', ' ');
  }
}
