import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';

export type RealtimeStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';

const TABLE_KEYS: Record<string, string[]> = {
  tasks: ['tasks'],
  projects: ['projects', 'tasks'],
  events: ['events'],
  task_comments: ['comments'],
  time_entries: ['time'],
  workspace_members: ['members', 'workspaces'],
};

/**
 * One channel per open workspace. Every postgres_changes binding is filtered to this
 * workspace (or to the user's own notifications) and Realtime authorizes each event against
 * the subscriber's RLS policies. After a reconnect we refetch everything so missed events
 * can't leave the UI stale. The channel is torn down on workspace/user change and unmount.
 */
export function useWorkspaceRealtime(workspaceId: string, userId: string): RealtimeStatus {
  const qc = useQueryClient();
  const [status, setStatus] = useState<RealtimeStatus>('connecting');

  useEffect(() => {
    if (import.meta.env.MODE === 'design-preview') {
      setStatus('live'); // no realtime server behind the preview mock
      return;
    }
    let hadError = false;
    const invalidate = (table: string) => {
      for (const key of TABLE_KEYS[table] ?? []) {
        qc.invalidateQueries({
          queryKey: key === 'workspaces' ? ['workspaces'] : [key, workspaceId],
        });
      }
    };
    const filter = `workspace_id=eq.${workspaceId}`;
    let channel: RealtimeChannel = supabase.channel(`workspace:${workspaceId}`);
    for (const table of Object.keys(TABLE_KEYS)) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter },
        () => invalidate(table),
      );
    }
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${userId}` },
      () => {
        qc.invalidateQueries({ queryKey: ['notifications', workspaceId] });
        qc.invalidateQueries({ queryKey: ['activity', workspaceId] });
      },
    );

    channel.subscribe((s) => {
      if (s === 'SUBSCRIBED') {
        setStatus('live');
        if (hadError) {
          // Recover anything we missed while disconnected.
          for (const key of [
            'tasks',
            'projects',
            'events',
            'members',
            'notifications',
            'activity',
            'time',
            'comments',
          ]) {
            qc.invalidateQueries({ queryKey: [key, workspaceId] });
          }
          hadError = false;
        }
      } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
        hadError = true;
        setStatus(navigator.onLine ? 'reconnecting' : 'offline');
      } else if (s === 'CLOSED') {
        hadError = true;
      }
    });

    const onOffline = () => setStatus('offline');
    const onOnline = () => setStatus('reconnecting');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      supabase.removeChannel(channel);
    };
  }, [qc, workspaceId, userId]);

  return status;
}
