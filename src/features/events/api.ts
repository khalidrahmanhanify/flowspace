import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase/client';
import type { Database, WorkspaceEvent } from '@/lib/supabase/types';

type EventInsert = Database['public']['Tables']['events']['Insert'];
type EventUpdate = Database['public']['Tables']['events']['Update'];

export function useEvents(workspaceId: string | undefined) {
  return useQuery({
    queryKey: ['events', workspaceId],
    enabled: !!workspaceId,
    queryFn: async (): Promise<WorkspaceEvent[]> => {
      const since = new Date(Date.now() - 90 * 86400_000).toISOString();
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('workspace_id', workspaceId!)
        .gte('end_at', since)
        .order('start_at')
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
}

/** Next event that hasn't ended and isn't cancelled. */
export function nextEvent(events: WorkspaceEvent[] | undefined, now = new Date()) {
  return (events ?? []).find((e) => !e.cancelled_at && new Date(e.end_at) > now) ?? null;
}

export function useCreateEvent(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<EventInsert, 'workspace_id'>) => {
      const { data, error } = await supabase
        .from('events')
        .insert({ ...input, workspace_id: workspaceId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events', workspaceId] }),
  });
}

export function useUpdateEvent(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: EventUpdate }) => {
      const { data, error } = await supabase
        .from('events')
        .update(patch)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('FORBIDDEN');
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events', workspaceId] }),
  });
}

export function useDeleteEvent(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from('events')
        .delete({ count: 'exact' })
        .eq('id', id);
      if (error) throw error;
      if (!count) throw new Error('FORBIDDEN');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events', workspaceId] }),
  });
}
