import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { TimeEntry } from '@/lib/supabase/types';

export function useTimeEntries(workspaceId: string | undefined, since: Date) {
  const sinceIso = since.toISOString();
  return useQuery({
    queryKey: ['time', workspaceId, 'since', sinceIso],
    enabled: !!workspaceId,
    queryFn: async (): Promise<TimeEntry[]> => {
      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .gte('started_at', sinceIso)
        .order('started_at', { ascending: false })
        .limit(5000);
      if (error) throw error;
      return data;
    },
  });
}

export function useTaskTimeEntries(workspaceId: string, taskId: string | null) {
  return useQuery({
    queryKey: ['time', workspaceId, 'task', taskId],
    enabled: !!taskId,
    queryFn: async (): Promise<TimeEntry[]> => {
      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('task_id', taskId!)
        .order('started_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
}

/** The user's running timer in this workspace (the DB allows only one per user overall). */
export function useActiveTimer(workspaceId: string, userId: string | undefined) {
  return useQuery({
    queryKey: ['time', workspaceId, 'active', userId],
    enabled: !!userId,
    queryFn: async (): Promise<TimeEntry | null> => {
      const { data, error } = await supabase
        .from('time_entries')
        .select('*')
        .eq('user_id', userId!)
        .is('ended_at', null)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function useStartTimer(workspaceId: string, userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const { error } = await supabase.from('time_entries').insert({
        workspace_id: workspaceId,
        task_id: taskId,
        user_id: userId,
        started_at: new Date().toISOString(),
      });
      if (error) {
        if (error.code === '23505')
          throw new Error('You already have a running timer. Stop it first.');
        throw error;
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['time', workspaceId] }),
  });
}

export function useStopTimer(_workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entry: TimeEntry) => {
      // Timers are capped at 24h by a DB constraint; clamp so a forgotten timer can still stop.
      const max = new Date(entry.started_at).getTime() + 24 * 3600_000;
      const end = new Date(Math.min(Date.now(), max)).toISOString();
      const { error } = await supabase
        .from('time_entries')
        .update({ ended_at: end })
        .eq('id', entry.id);
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['time'] }),
  });
}

export function useAddTimeEntry(workspaceId: string, userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      taskId: string;
      startedAt: string;
      endedAt: string;
      note?: string;
    }) => {
      const { error } = await supabase.from('time_entries').insert({
        workspace_id: workspaceId,
        task_id: input.taskId,
        user_id: userId,
        started_at: input.startedAt,
        ended_at: input.endedAt,
        note: input.note || null,
      });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['time', workspaceId] }),
  });
}

export function useDeleteTimeEntry(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from('time_entries')
        .delete({ count: 'exact' })
        .eq('id', id);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['time', workspaceId] }),
  });
}
